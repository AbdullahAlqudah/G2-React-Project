<?php

namespace App\Services\Student;

use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Services\Learning\PublishedQuizContent;
use Illuminate\Validation\ValidationException;

/**
 * Shared snapshot/answer/grading lifecycle.
 * Callers own route authorization, entitlement checks and required row locks.
 */
class StudentAttemptWorkflow
{
    public function __construct(
        private readonly PublishedQuizContent $content,
        private readonly AttemptGrader $grader,
    ) {}

    public function create(User $student, Quiz $quiz, array $questions, array $context): QuizAttempt
    {
        $this->grader->validateSnapshot($questions);
        $duration = $quiz->duration_minutes === null ? null : (int) $quiz->duration_minutes;
        $passing = (float) $quiz->passing_grade;
        if (($duration !== null && ($duration < 1 || $duration > 1440)) || $passing < 0 || $passing > 100) {
            throw ValidationException::withMessages(['quiz' => 'Invalid assessment duration or passing grade.']);
        }

        $questions[0]['_attempt'] = [
            'version' => 1, 'type' => $quiz->type->value, 'title' => $quiz->title,
            'instructions' => $quiz->instructions, 'required_skills' => [],
            'duration_minutes' => $duration, 'passing_grade' => $passing,
            ...$context,
        ];

        return QuizAttempt::create([
            'user_id' => $student->id, 'quiz_id' => $quiz->id,
            'question_snapshot' => $questions, 'answers' => [],
            'status' => QuizAttemptStatus::Started->value,
            'total_marks' => $this->grader->totalMarks($questions), 'started_at' => now(),
        ])->load('quiz');
    }

    public function snapshot(User $student, Quiz $quiz): array
    {
        return json_decode(json_encode($this->content->snapshotForAttempt($student, $quiz), JSON_THROW_ON_ERROR),
            true, 512, JSON_THROW_ON_ERROR);
    }

    public function resume(QuizAttempt $attempt, QuizType $type): array
    {
        $meta = $this->managedMeta($attempt, $type);
        if ($attempt->status === QuizAttemptStatus::Started && $this->expired($attempt, $meta)) {
            $this->finish($attempt, $meta);
        }
        return $this->detail($attempt, $type);
    }

    public function save(QuizAttempt $attempt, QuizType $type, int $questionId, mixed $answer): array
    {
        $meta = $this->managedMeta($attempt, $type);
        abort_unless($attempt->status === QuizAttemptStatus::Started, 409, 'The attempt is already submitted.');
        if ($this->expired($attempt, $meta)) {
            $this->finish($attempt, $meta);
            return $this->detail($attempt, $type);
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
        return $this->detail($attempt, $type);
    }

    public function submit(QuizAttempt $attempt, QuizType $type): array
    {
        $meta = $this->managedMeta($attempt, $type);
        if ($attempt->status === QuizAttemptStatus::Started) {
            $this->finish($attempt, $meta);
        }
        return $this->detail($attempt, $type);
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
        ]);
    }

    public function meta(QuizAttempt $attempt, QuizType $type): ?array
    {
        $meta = $attempt->question_snapshot[0]['_attempt'] ?? null;
        return is_array($meta) && ($meta['type'] ?? null) === $type->value
            && ($meta['version'] ?? null) === 1 ? $meta : null;
    }

    private function managedMeta(QuizAttempt $attempt, QuizType $type): array
    {
        $meta = $this->meta($attempt, $type);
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

    public function summary(QuizAttempt $attempt, QuizType $type): array
    {
        $meta = $this->meta($attempt, $type);
        return [
            'id' => $attempt->id, 'quiz_id' => $attempt->quiz_id,
            'title' => $meta['title'] ?? $attempt->quiz?->title,
            'type' => $type->value,
            'career_path_id' => $meta['career_path_id'] ?? $attempt->quiz?->career_path_id,
            'career_path_title' => $meta['career_path_title'] ?? null,
            'course_id' => $meta['course_id'] ?? $attempt->quiz?->course_id,
            'course_title' => $meta['course_title'] ?? null,
            'lesson_id' => $meta['lesson_id'] ?? $attempt->quiz?->lesson_id,
            'lesson_title' => $meta['lesson_title'] ?? null,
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

    public function detail(QuizAttempt $attempt, QuizType $type): array
    {
        $meta = $this->meta($attempt, $type);
        $started = $attempt->status === QuizAttemptStatus::Started;
        $data = [
            ...$this->summary($attempt, $type),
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

        // Course assessments may be reviewed only after final grading, not
        // during STARTED or SUBMITTED. Placement keys are never disclosed.
        if ($type === QuizType::Course) {
            $data['review'] = $meta && $attempt->status === QuizAttemptStatus::Graded
                ? $this->review($attempt) : [];
        }
        return $data;
    }

    private function review(QuizAttempt $attempt): array
    {
        $answers = collect($attempt->answers ?? [])->keyBy('question_id');
        $objective = collect($this->grader->grade($attempt->question_snapshot, $attempt->answers ?? [])['items'])
            ->keyBy('question_id');

        return collect($attempt->question_snapshot)->map(function (array $question) use ($answers, $objective): array {
            $id = (int) $question['id'];
            $written = $question['type'] === 'written';
            $answer = $answers->get($id)['answer'] ?? null;
            $item = $objective->get($id);
            return [
                'question_id' => $id, 'question' => $question['question'],
                'type' => $question['type'], 'student_answer' => $answer,
                'correct_answer' => $written ? null : ($question['correct_answer'][0] ?? null),
                'explanation' => $question['explanation'] ?? null,
                'earned_marks' => $item['earned_marks'],
                'total_marks' => $item['total_marks'],
                'is_correct' => $written ? null : ($answer !== null && $answer === ($question['correct_answer'][0] ?? null)),
            ];
        })->values()->all();
    }
}
