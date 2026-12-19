<?php

namespace App\Services\Learning;

use App\Enums\QuizType;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Course;
use App\Models\Question;
use App\Models\Quiz;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class PublishedQuizContent
{
    public function __construct(private readonly InstructorContentAccess $access) {}

    public function authorizeStudent(User $student, Quiz $quiz, ?Course $course = null): void
    {
        abort_unless($quiz->is_published, 404);
        abort_unless($student->role === UserRole::Student && $student->status === UserStatus::Active
            && $student->hasVerifiedEmail(), 403);

        if ($quiz->type === QuizType::Course) {
            $course ??= $quiz->course;
            abort_unless($course && $this->access->enrolled($student, $course), 403);

            return;
        }

        abort_unless($quiz->career_path_id
            && $quiz->creator()->where($this->access->approvedInstructor(...))->exists(), 404);
    }

    // DEV 5 calls this inside the transaction that creates the attempt and persists the returned snapshot.
    public function snapshotForAttempt(User $student, Quiz $quiz): array
    {
        return DB::transaction(function () use ($student, $quiz): array {
            // Match instructor authoring's lock order so a publish or edit cannot split the snapshot.
            $course = $quiz->course_id ? Course::query()->lockForUpdate()->find($quiz->course_id) : null;
            $current = Quiz::query()->lockForUpdate()->findOrFail($quiz->id);
            abort_if($current->course_id !== $quiz->course_id, 409, 'The quiz assignment changed. Reload and try again.');
            $this->authorizeStudent($student, $current, $course);

            return $this->snapshot($current);
        });
    }

    public function snapshot(Quiz $quiz): array
    {
        abort_unless($quiz->is_published, 404);

        return $quiz->questions()->orderBy('id')->get()->map(fn (Question $question) => $question->only([
            'id', 'question', 'type', 'options', 'marks', 'skill_id',
            'correct_answer', 'grading_criteria', 'explanation',
        ]))->all();
    }

    public function forStudent(array $snapshot): array
    {
        // Only this projection belongs in Start Quiz and other student responses.
        return array_map(fn (array $question) => Arr::only($question, [
            'id', 'question', 'type', 'options', 'marks', 'skill_id',
        ]), $snapshot);
    }
}
