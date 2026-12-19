<?php

namespace App\Services\Instructor;

use App\Enums\CourseStatus;
use App\Enums\QuizType;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class QuizService
{
    public function owned(User $user, Quiz $quiz): void
    {
        abort_unless($quiz->created_by === $user->id, 403);
        if ($quiz->course_id) {
            Gate::authorize('manage', Course::findOrFail($quiz->course_id));
        }
    }

    public function save(User $user, array $data, ?Quiz $quiz = null, array $questions = []): Quiz
    {
        return DB::transaction(function () use ($user, $data, $quiz, $questions): Quiz {
            if ($quiz) {
                $quiz = $this->lockDraft($user, $quiz, $data['course_id'] ?? null);
                if ($quiz->attempts()->exists() &&
                    ($quiz->type->value !== $data['type']
                    || $quiz->course_id !== (isset($data['course_id']) ? (int) $data['course_id'] : null)
                    || $quiz->lesson_id !== (isset($data['lesson_id']) ? (int) $data['lesson_id'] : null)
                    || $quiz->career_path_id !== (isset($data['career_path_id']) ? (int) $data['career_path_id'] : null))) {
                    throw ValidationException::withMessages(['type' => 'A quiz with attempts must keep its current assignment.']);
                }
                if ($data['type'] === QuizType::Placement->value && $quiz->questions()->whereNull('skill_id')->exists()) {
                    throw ValidationException::withMessages(['type' => 'Placement questions require a skill.']);
                }
            }

            $data = $this->assignment($data);
            $quiz ??= new Quiz(['created_by' => $user->id, 'is_published' => false]);
            $quiz->fill($data)->save();
            foreach ($questions as $question) {
                $quiz->questions()->create([...$question, 'created_by' => $user->id, 'is_ai_generated' => true]);
            }

            return $quiz;
        });
    }

    public function editDraft(User $user, Quiz $quiz, Closure $edit): mixed
    {
        return DB::transaction(fn () => $edit($this->lockDraft($user, $quiz)));
    }

    public function publish(User $user, Quiz $quiz, bool $publish): Quiz
    {
        return DB::transaction(function () use ($user, $quiz, $publish): Quiz {
            $quiz = $this->lockQuiz($user, $quiz);
            $this->assignment($quiz->only(['type', 'course_id', 'lesson_id', 'career_path_id']));

            if ($publish && ! $quiz->questions()->exists()) {
                throw ValidationException::withMessages(['questions' => 'Add at least one question before publishing.']);
            }

            if ($publish && $quiz->type === QuizType::Placement && $quiz->questions()->whereNull('skill_id')->exists()) {
                throw ValidationException::withMessages(['questions' => 'Assign a skill to every placement question.']);
            }

            $quiz->update(['is_published' => $publish]);

            return $quiz;
        });
    }

    private function lockDraft(User $user, Quiz $quiz, int|string|null $targetCourse = null): Quiz
    {
        $locked = $this->lockQuiz($user, $quiz, $targetCourse);
        abort_if($locked->is_published, 409, 'Unpublish the quiz before editing.');
        $this->assignment($locked->only(['type', 'course_id', 'lesson_id', 'career_path_id']));

        return $locked;
    }

    private function lockQuiz(User $user, Quiz $quiz, int|string|null $targetCourse = null): Quiz
    {
        $this->owned($user, $quiz);
        $courseIds = array_unique(array_filter([$quiz->course_id, $targetCourse]));
        if ($courseIds !== []) {
            Course::query()->whereKey(array_values($courseIds))->orderBy('id')->lockForUpdate()->get(['id']);
        }

        $locked = Quiz::query()->lockForUpdate()->findOrFail($quiz->id);
        abort_if($locked->course_id !== $quiz->course_id, 409, 'The quiz assignment changed. Reload and try again.');

        return $locked;
    }

    private function assignment(array $data): array
    {
        if (in_array($data['type'], [QuizType::Placement, QuizType::Placement->value], true)) {
            return [...$data, 'course_id' => null, 'lesson_id' => null];
        }

        $course = Course::query()->lockForUpdate()->findOrFail($data['course_id']);
        Gate::authorize('manage', $course);
        abort_if(
            $course->status === CourseStatus::PendingApproval,
            409,
            'This course is awaiting admin approval.'
        );
        $lessonId = $data['lesson_id'] ?? null;
        if ($lessonId && ! Lesson::query()->whereHas('section', fn ($query) => $query->where('course_id', $course->id))->whereKey($lessonId)->exists()) {
            throw ValidationException::withMessages(['lesson_id' => 'Choose a lesson from the selected course.']);
        }

        return [...$data, 'career_path_id' => null, 'lesson_id' => $lessonId];
    }
}
