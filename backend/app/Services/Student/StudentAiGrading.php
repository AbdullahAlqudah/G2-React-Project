<?php

namespace App\Services\Student;

use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class StudentAiGrading
{
    private const BATCH_SIZE = 3;
    private const MAX_DATA_CHARS = 32000;

    public function __construct(
        private readonly StudentAiClient $ai,
        private readonly StudentAttemptWorkflow $workflow,
        private readonly AttemptGrader $grader,
        private readonly CourseQuizAssessment $courses,
        private readonly PlacementAssessment $placement,
    ) {}

    private function locked(User $student, int $id, QuizType $type, \Closure $callback): mixed
    {
        $student = User::query()->findOrFail($student->id);
        abort_unless($student->role === UserRole::Student && $student->status === UserStatus::Active
            && $student->hasVerifiedEmail(), 403);
        return match ($type) {
            QuizType::Course => $this->courses->withOwnedLockedAttempt($student, $id, $callback),
            QuizType::Placement => $this->placement->withOwnedLockedAttempt($student, $id, $callback),
        };
    }

    private function fingerprint(QuizAttempt $attempt): string
    {
        return hash('sha256', json_encode([$attempt->question_snapshot, $attempt->answers], JSON_THROW_ON_ERROR));
    }

    private function batch(QuizAttempt $attempt, array $state): array
    {
        $done = array_column($state['evaluations'], 'question_id');
        $batch = [];
        $size = 0;
        foreach ($this->workflow->writtenQuestions($attempt) as $question) {
            if (in_array($question['question_id'], $done, true)) {
                continue;
            }
            $chars = mb_strlen(json_encode($question, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
            if ($chars > self::MAX_DATA_CHARS) {
                throw ValidationException::withMessages(['assessment' => 'A written question exceeds the supported grading context. Contact the instructor.']);
            }
            if (count($batch) >= self::BATCH_SIZE || $size + $chars > self::MAX_DATA_CHARS) {
                break;
            }
            $batch[] = $question;
            $size += $chars;
        }
        return $batch;
    }

    public function grade(User $student, int $id, QuizType $type): array
    {
        // Existing course/quiz/attempt locking protects the reservation and final
        // write. The external call runs outside of a database transaction.
        $reservation = $this->locked($student, $id, $type, function (QuizAttempt $attempt) use ($type): array {
            abort_unless($this->workflow->meta($attempt, $type), 409, 'Legacy attempt cannot be AI graded.');
            if ($attempt->status === QuizAttemptStatus::Graded) {
                return ['completed' => $this->workflow->detail($attempt, $type)];
            }
            abort_unless($attempt->status === QuizAttemptStatus::Submitted, 409, 'Submit the attempt first.');
            $state = $this->workflow->writtenState($attempt);
            abort_unless($state !== null, 409, 'Existing evaluation format is not supported.');
            abort_if(($state['status'] ?? null) === 'processing'
                && (int) ($state['lease_until'] ?? 0) > now()->timestamp, 409, 'Grading is already processing. Refresh the result.');
            $batch = $this->batch($attempt, $state);
            abort_unless($batch, 409, 'No pending written answers.');
            abort_unless($this->ai->available(), 503, 'AI grading is not configured.');
            $lease = (string) Str::uuid();
            $state['status'] = 'processing';
            $state['lease_id'] = $lease;
            $state['lease_until'] = now()->timestamp + max(180, (int) config('services.gemini.timeout', 60) + 30);
            $attempt->update(['ai_feedback' => $state]);
            return ['lease' => $lease, 'fingerprint' => $this->fingerprint($attempt), 'batch' => $batch];
        });
        if (isset($reservation['completed'])) {
            return $reservation['completed'];
        }

        try {
            $evaluations = $this->ai->grade($reservation['batch']);
        } catch (Throwable) {
            // A failed or malformed model response never finalizes a grade.
            // Release our lease while preserving previously accepted batches.
            $this->locked($student, $id, $type, function (QuizAttempt $attempt) use ($reservation): void {
                $state = $this->workflow->writtenState($attempt);
                if ($attempt->status === QuizAttemptStatus::Submitted && ($state['lease_id'] ?? null) === $reservation['lease']) {
                    $state['status'] = 'failed';
                    unset($state['lease_id'], $state['lease_until']);
                    $attempt->update(['ai_feedback' => $state]);
                }
            });
            abort(502, 'AI grading could not complete this batch. Retry without losing saved answers.');
        }

        return $this->locked($student, $id, $type, function (QuizAttempt $attempt) use ($type, $reservation, $evaluations): array {
            $state = $this->workflow->writtenState($attempt);
            abort_unless($attempt->status === QuizAttemptStatus::Submitted
                && ($state['lease_id'] ?? null) === $reservation['lease']
                && hash_equals($reservation['fingerprint'], $this->fingerprint($attempt)), 409,
                'Attempt changed during grading. Reload.');
            $state['evaluations'] = [...$state['evaluations'], ...$evaluations];
            unset($state['lease_id'], $state['lease_until']);
            $meta = $this->workflow->meta($attempt, $type);
            abort_unless($meta, 409);
            $result = $this->grader->grade($attempt->question_snapshot, $attempt->answers ?? [],
                $meta['required_skills'], array_column($state['evaluations'], 'awarded_marks', 'question_id'));
            $pending = $result['pending_written_count'] > 0;
            $state['status'] = $pending ? 'pending' : 'complete';
            // For placement, the model's answer suggestions and question-level
            // feedback are privately stored but never exposed through this API.
            $attempt->update([
                'ai_feedback' => $state,
                'status' => $pending ? QuizAttemptStatus::Submitted->value : QuizAttemptStatus::Graded->value,
                'score' => $result['score'], 'total_marks' => $result['total_marks'],
                'skill_scores' => $result['skill_scores'],
                'passed' => $pending ? null : $result['percentage'] >= $meta['passing_grade'],
            ]);
            // The original submitted_at remains unchanged.
            return $this->workflow->detail($attempt, $type);
        });
    }
}
