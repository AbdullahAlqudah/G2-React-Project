<?php

namespace App\Services\Student;

use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Models\CareerPath;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use App\Services\Learning\PublishedQuizContent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PlacementAssessment
{
    public function __construct(
        private readonly PublishedQuizContent $content,
        private readonly InstructorContentAccess $access,
        private readonly AttemptGrader $grader,
    ) {}

    private function skills(CareerPath $path): array
    {
        return $path->skills()->orderBy('skills.id')->get(['skills.id', 'skills.name'])
            ->map(fn ($skill) => [
                'skill_id' => $skill->id, 'name' => $skill->name,
                'required_level' => $skill->pivot->required_level,
            ])->values()->all();
    }

    private function attempts(User $student): Builder
    {
        return QuizAttempt::query()->where('user_id', $student->id)
            ->whereHas('quiz', fn (Builder $quiz) => $quiz->placement());
    }

    public function overview(User $student, ?int $pathId): array
    {
        $selectedId = $pathId ?? $student->career_path_id;
        $path = $selectedId ? CareerPath::query()->find($selectedId) : null;
        $quizzes = $path ? Quiz::query()->placement()->where('career_path_id', $path->id)
            ->where('is_published', true)->whereHas('creator', $this->access->approvedInstructor(...))
            ->select(['id', 'title', 'instructions', 'career_path_id', 'duration_minutes', 'passing_grade'])
            ->withCount('questions')->orderBy('id')->get()
            ->map(fn (Quiz $quiz) => [
                'id' => $quiz->id, 'title' => $quiz->title, 'instructions' => $quiz->instructions,
                'duration_minutes' => $quiz->duration_minutes, 'questions_count' => $quiz->questions_count,
                'passing_grade' => (float) $quiz->passing_grade,
            ])->values() : [];
        return [
            'career_goal_id' => $student->career_path_id,
            'paths' => CareerPath::query()->orderBy('title')->get(['id', 'title']),
            'selected_path' => $path ? ['id' => $path->id, 'title' => $path->title, 'skills' => $this->skills($path)] : null,
            'quizzes' => $quizzes,
        ];
    }

    public function history(User $student, int $page): array
    {
        $paginator = $this->attempts($student)->with('quiz:id,title,career_path_id,type,duration_minutes,passing_grade,instructions')
            ->orderByDesc('id')->paginate(10, ['*'], 'page', $page);
        return [
            'data' => $paginator->getCollection()->map(fn (QuizAttempt $attempt) => $this->summary($attempt))->values(),
            'meta' => ['current_page' => $paginator->currentPage(), 'last_page' => $paginator->lastPage(), 'total' => $paginator->total()],
        ];
    }

    public function start(User $student, Quiz $quiz): array
    {
        return DB::transaction(function () use ($student, $quiz): array {
            // Serialized per quiz, including concurrent starts; assignment cannot change.
            $locked = Quiz::query()->lockForUpdate()->findOrFail($quiz->id);
            abort_unless($locked->type === QuizType::Placement && $locked->career_path_id, 404);

            $existing = $this->attempts($student)->where('quiz_id', $locked->id)
                ->where('status', QuizAttemptStatus::Started->value)->lockForUpdate()->latest('id')->first();
            if ($existing) {
                $meta = $this->managedMeta($existing);
                if ($this->expired($existing, $meta)) {
                    $this->finish($existing, $meta);
                }
                return $this->detail($existing);
            }

            // DEV 3's private authoring snapshot is saved in the same transaction.
            // Normalize backed enums/decimals to the JSON-compatible representation.
            $questions = json_decode(json_encode($this->content->snapshotForAttempt($student, $locked), JSON_THROW_ON_ERROR),
                true, 512, JSON_THROW_ON_ERROR);
            $this->grader->validateSnapshot($questions);
            $path = CareerPath::query()->findOrFail($locked->career_path_id);
            $skills = $this->skills($path);
            $allowed = array_map(fn (array $skill) => (int) $skill['skill_id'], $skills);
            foreach ($questions as $question) {
                if (! in_array((int) ($question['skill_id'] ?? 0), $allowed, true)) {
                    throw ValidationException::withMessages(['quiz' => 'All placement questions must map to skills of the selected career path.']);
                }
            }

            $duration = $locked->duration_minutes === null ? null : (int) $locked->duration_minutes;
            $passing = (float) $locked->passing_grade;
            if (($duration !== null && ($duration < 1 || $duration > 1440)) || $passing < 0 || $passing > 100) {
                throw ValidationException::withMessages(['quiz' => 'Invalid assessment duration or passing grade.']);
            }
            // Preserve the shared list-of-questions format. Metadata on the first
            // private question remains invisible through PublishedQuizContent::forStudent.
            $questions[0]['_attempt'] = [
                'version' => 1, 'type' => 'placement', 'title' => $locked->title,
                'instructions' => $locked->instructions, 'career_path_id' => $path->id,
                'career_path_title' => $path->title, 'required_skills' => $skills,
                'duration_minutes' => $duration, 'passing_grade' => $passing,
            ];

            $attempt = QuizAttempt::create([
                'user_id' => $student->id, 'quiz_id' => $locked->id,
                'question_snapshot' => $questions, 'answers' => [],
                'status' => QuizAttemptStatus::Started->value,
                'total_marks' => $this->grader->totalMarks($questions), 'started_at' => now(),
            ]);
            return $this->detail($attempt->load('quiz'));
        }, 3);
    }

    public function show(User $student, int $id): array
    {
        return $this->detail($this->attempts($student)->with('quiz')->findOrFail($id));
    }

    public function save(User $student, int $id, int $questionId, mixed $answer): array
    {
        return DB::transaction(function () use ($student, $id, $questionId, $answer): array {
            $attempt = $this->attempts($student)->lockForUpdate()->findOrFail($id);
            $meta = $this->managedMeta($attempt);
            abort_unless($attempt->status === QuizAttemptStatus::Started, 409, 'The attempt is already submitted.');
            if ($this->expired($attempt, $meta)) {
                $this->finish($attempt, $meta);
                return $this->detail($attempt);
            }
            $question = collect($attempt->question_snapshot)->first(fn (array $row) => (int) ($row['id'] ?? 0) === $questionId);
            if (! $question) {
                throw ValidationException::withMessages(['question_id' => 'This question does not belong to the attempt.']);
            }
            $normalized = $this->grader->normalizeAnswer($question, $answer);
            $answers = collect($attempt->answers ?? [])->keyBy('question_id');
            if ($normalized === null) {
                $answers->forget($questionId);
            } else {
                $answers->put($questionId, ['question_id' => $questionId, 'answer' => $normalized]);
            }
            $attempt->update(['answers' => $answers->values()->all()]);
            return $this->detail($attempt);
        }, 3);
    }

    public function submit(User $student, int $id): array
    {
        return DB::transaction(function () use ($student, $id): array {
            $attempt = $this->attempts($student)->lockForUpdate()->findOrFail($id);
            $meta = $this->managedMeta($attempt);
            if ($attempt->status === QuizAttemptStatus::Started) {
                $this->finish($attempt, $meta);
            }
            return $this->detail($attempt);
        }, 3);
    }

    private function finish(QuizAttempt $attempt, array $meta): void
    {
        $result = $this->grader->grade($attempt->question_snapshot, $attempt->answers ?? [], $meta['required_skills']);
        $pending = $result['pending_written_count'] > 0;
        $attempt->update([
            'status' => $pending ? QuizAttemptStatus::Submitted->value : QuizAttemptStatus::Graded->value,
            'score' => $result['score'], 'total_marks' => $result['total_marks'],
            'passed' => $pending ? null : $result['percentage'] >= $meta['passing_grade'],
            'skill_scores' => $result['skill_scores'], 'submitted_at' => now(),
            // No synthetic Gemini output. The pending written-grading flow is MEGA 06.
        ]);
    }

    private function meta(QuizAttempt $attempt): ?array
    {
        $meta = $attempt->question_snapshot[0]['_attempt'] ?? null;
        return is_array($meta) && ($meta['type'] ?? null) === 'placement'
            && ($meta['version'] ?? null) === 1 ? $meta : null;
    }

    private function managedMeta(QuizAttempt $attempt): array
    {
        $meta = $this->meta($attempt);
        abort_unless($meta, 409, 'This legacy attempt cannot be modified by the new assessment workflow.');
        return $meta;
    }

    private function deadline(QuizAttempt $attempt, array $meta)
    {
        return isset($meta['duration_minutes']) ? $attempt->started_at?->copy()->addMinutes((int) $meta['duration_minutes']) : null;
    }

    private function expired(QuizAttempt $attempt, array $meta): bool
    {
        $deadline = $this->deadline($attempt, $meta);
        return $deadline !== null && now()->gte($deadline);
    }

    private function summary(QuizAttempt $attempt): array
    {
        $meta = $this->meta($attempt);
        return [
            'id' => $attempt->id, 'quiz_id' => $attempt->quiz_id,
            'title' => $meta['title'] ?? $attempt->quiz?->title,
            'career_path_id' => $meta['career_path_id'] ?? $attempt->quiz?->career_path_id,
            'career_path_title' => $meta['career_path_title'] ?? null,
            'status' => $attempt->status->value,
            'score' => $attempt->score === null ? null : (float) $attempt->score,
            'total_marks' => $attempt->total_marks === null ? null : (float) $attempt->total_marks,
            'percentage' => $attempt->score !== null && (float) $attempt->total_marks > 0
                ? round((float) $attempt->score / (float) $attempt->total_marks * 100, 2) : null,
            'passed' => $attempt->passed,
            'started_at' => $attempt->started_at?->toISOString(),
            'submitted_at' => $attempt->submitted_at?->toISOString(),
            'managed' => $meta !== null,
        ];
    }

    private function detail(QuizAttempt $attempt): array
    {
        $meta = $this->meta($attempt);
        $started = $attempt->status === QuizAttemptStatus::Started;
        return [
            ...$this->summary($attempt),
            'instructions' => $meta['instructions'] ?? null,
            'passing_grade' => $meta['passing_grade'] ?? null,
            'required_skills' => $meta['required_skills'] ?? [],
            'deadline' => $meta ? $this->deadline($attempt, $meta)?->toISOString() : null,
            'server_now' => now()->toISOString(),
            'expired' => $meta && $started && $this->expired($attempt, $meta),
            'questions' => $meta && $started ? $this->content->forStudent($attempt->question_snapshot) : [],
            'answers' => $meta && $started ? ($attempt->answers ?? []) : [],
            'skill_scores' => $meta && ! $started ? ($attempt->skill_scores ?? []) : [],
        ];
    }
}
