<?php

namespace App\Services\Student;

use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Models\CareerPath;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PlacementAssessment
{
    public function __construct(
        private readonly StudentAttemptWorkflow $workflow,
        private readonly InstructorContentAccess $access,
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
        $paginator = $this->attempts($student)->with('quiz:id,title,career_path_id,course_id,lesson_id,type,duration_minutes,passing_grade,instructions')
            ->orderByDesc('id')->paginate(10, ['*'], 'page', $page);
        return [
            'data' => $paginator->getCollection()->map(fn (QuizAttempt $attempt) => $this->workflow->summary($attempt, QuizType::Placement))->values(),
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
                return $this->workflow->resume($existing, QuizType::Placement);
            }

            $questions = $this->workflow->snapshot($student, $locked);
            $path = CareerPath::query()->findOrFail($locked->career_path_id);
            $skills = $this->skills($path);
            $allowed = array_map(fn (array $skill) => (int) $skill['skill_id'], $skills);
            foreach ($questions as $question) {
                if (! in_array((int) ($question['skill_id'] ?? 0), $allowed, true)) {
                    throw ValidationException::withMessages(['quiz' => 'All placement questions must map to skills of the selected career path.']);
                }
            }

            $attempt = $this->workflow->create($student, $locked, $questions, [
                'career_path_id' => $path->id, 'career_path_title' => $path->title, 'required_skills' => $skills,
            ]);
            return $this->workflow->detail($attempt, QuizType::Placement);
        }, 3);
    }

    public function show(User $student, int $id): array
    {
        return $this->workflow->detail($this->attempts($student)->with('quiz')->findOrFail($id), QuizType::Placement);
    }

    public function save(User $student, int $id, int $questionId, mixed $answer): array
    {
        return DB::transaction(function () use ($student, $id, $questionId, $answer): array {
            $attempt = $this->attempts($student)->lockForUpdate()->findOrFail($id);
            return $this->workflow->save($attempt, QuizType::Placement, $questionId, $answer);
        }, 3);
    }

    public function submit(User $student, int $id): array
    {
        return DB::transaction(function () use ($student, $id): array {
            $attempt = $this->attempts($student)->lockForUpdate()->findOrFail($id);
            return $this->workflow->submit($attempt, QuizType::Placement);
        }, 3);
    }

    // For DEV 5 AI grading: keep authorization and existing lock order.
    public function withOwnedLockedAttempt(User $student, int $id, \Closure $callback): mixed
    {
        return DB::transaction(function () use ($student, $id, $callback) {
            $attempt = $this->attempts($student)->lockForUpdate()->findOrFail($id);
            $quiz = Quiz::query()->findOrFail($attempt->quiz_id);
            abort_unless($quiz->type === QuizType::Placement, 404);
            $attempt->setRelation('quiz', $quiz);
            return $callback($attempt);
        }, 3);
    }
}
