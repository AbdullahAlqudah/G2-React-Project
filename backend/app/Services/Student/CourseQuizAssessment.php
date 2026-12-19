<?php

namespace App\Services\Student;

use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Skill;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class CourseQuizAssessment
{
    public function __construct(
        private readonly StudentAttemptWorkflow $workflow,
        private readonly InstructorContentAccess $access,
        private readonly StudentOverview $overview,
    ) {}

    private function eligibleCourseIds(User $student): Builder
    {
        return $this->overview->eligible($student)->select('enrollments.course_id');
    }

    private function attempts(User $student): Builder
    {
        return QuizAttempt::query()->where('user_id', $student->id)
            ->whereHas('quiz', fn (Builder $quiz) => $quiz->where('type', QuizType::Course->value));
    }

    public function listing(User $student, ?int $courseId, int $page): array
    {
        if ($courseId !== null) {
            $course = Course::query()->findOrFail($courseId);
            abort_unless($this->access->eligibleEnrollment($student, $course), 403);
        }
        $query = Quiz::query()->where('type', QuizType::Course->value)->where('is_published', true)
            ->whereIn('course_id', $this->eligibleCourseIds($student))
            ->where(fn (Builder $quiz) => $quiz->whereNull('lesson_id')->orWhereHas('lesson.section',
                fn (Builder $section) => $section->whereColumn('sections.course_id', 'quizzes.course_id')))
            ->when($courseId !== null, fn (Builder $quiz) => $quiz->where('course_id', $courseId))
            ->select(['id', 'title', 'instructions', 'course_id', 'lesson_id', 'duration_minutes', 'passing_grade'])
            ->with(['course:id,title', 'lesson:id,title'])->withCount('questions')->orderByDesc('id');
        $paginator = $query->paginate(12, ['*'], 'page', $page);

        return [
            'data' => $paginator->getCollection()->map(fn (Quiz $quiz) => [
                'id' => $quiz->id, 'title' => $quiz->title, 'instructions' => $quiz->instructions,
                'course_id' => $quiz->course_id, 'course_title' => $quiz->course?->title,
                'lesson_id' => $quiz->lesson_id, 'lesson_title' => $quiz->lesson?->title,
                'questions_count' => $quiz->questions_count, 'duration_minutes' => $quiz->duration_minutes,
                'passing_grade' => (float) $quiz->passing_grade,
            ])->values(),
            'meta' => ['current_page' => $paginator->currentPage(), 'last_page' => $paginator->lastPage(), 'total' => $paginator->total()],
        ];
    }

    public function history(User $student, ?int $courseId, int $page): array
    {
        if ($courseId !== null) {
            $course = Course::query()->findOrFail($courseId);
            abort_unless($this->access->eligibleEnrollment($student, $course), 403);
        }
        $query = $this->attempts($student)->whereHas('quiz', fn (Builder $quiz) => $quiz
            ->whereIn('course_id', $this->eligibleCourseIds($student))
            ->when($courseId !== null, fn (Builder $q) => $q->where('course_id', $courseId)))
            ->with('quiz:id,title,course_id,lesson_id,career_path_id,type')->orderByDesc('id');
        $paginator = $query->paginate(10, ['*'], 'page', $page);
        return [
            'data' => $paginator->getCollection()->map(fn (QuizAttempt $attempt) => $this->workflow->summary($attempt, QuizType::Course))->values(),
            'meta' => ['current_page' => $paginator->currentPage(), 'last_page' => $paginator->lastPage(), 'total' => $paginator->total()],
        ];
    }

    // Mirrors MEGA 02's enrollment-lock strategy; DEV 2's confirmed entitlement
    // remains authoritative. Locks use course first, then enrollment/payment.
    private function lockEntitlement(User $student, int $courseId): Course
    {
        $course = Course::query()->lockForUpdate()->findOrFail($courseId);
        $enrollment = Enrollment::query()->where('course_id', $course->id)->where('user_id', $student->id)
            ->lockForUpdate()->first();
        abort_unless($enrollment, 403);
        if ($enrollment->order_item_id !== null) {
            $item = OrderItem::query()->lockForUpdate()->find($enrollment->order_item_id);
            abort_unless($item && Order::query()->lockForUpdate()->find($item->order_id), 403);
        }
        $eligible = $this->access->eligibleEnrollment($student, $course);
        abort_unless($eligible && $eligible->is($enrollment), 403);
        return $course;
    }

    public function start(User $student, Quiz $quiz): array
    {
        abort_unless($quiz->type === QuizType::Course && $quiz->course_id, 404);
        return DB::transaction(function () use ($student, $quiz): array {
            $course = $this->lockEntitlement($student, (int) $quiz->course_id);
            $locked = Quiz::query()->lockForUpdate()->findOrFail($quiz->id);
            abort_unless($locked->type === QuizType::Course && (int) $locked->course_id === (int) $course->id, 409,
                'The quiz assignment changed. Reload and try again.');
            $existing = $this->attempts($student)->where('quiz_id', $locked->id)
                ->where('status', QuizAttemptStatus::Started->value)->lockForUpdate()->latest('id')->first();
            if ($existing) {
                return $this->workflow->resume($existing, QuizType::Course);
            }

            $questions = $this->workflow->snapshot($student, $locked);
            $skillIds = collect($questions)->pluck('skill_id')->filter()->unique()->values()->all();
            $skills = Skill::query()->whereIn('id', $skillIds)->orderBy('id')->get(['id', 'name'])
                ->map(fn (Skill $skill) => ['skill_id' => $skill->id, 'name' => $skill->name, 'required_level' => null])->all();
            $lesson = $locked->lesson_id ? Lesson::query()->whereHas('section', fn (Builder $section) => $section->where('course_id', $course->id))
                ->find($locked->lesson_id) : null;
            abort_if($locked->lesson_id && ! $lesson, 422, 'The quiz lesson is not part of the course.');

            $attempt = $this->workflow->create($student, $locked, $questions, [
                'course_id' => $course->id, 'course_title' => $course->title,
                'lesson_id' => $lesson?->id, 'lesson_title' => $lesson?->title, 'required_skills' => $skills,
            ]);
            return $this->workflow->detail($attempt, QuizType::Course);
        }, 3);
    }

    public function show(User $student, int $id): array
    {
        $attempt = $this->attempts($student)->with('quiz.course')->findOrFail($id);
        $course = $attempt->quiz?->course;
        abort_unless($course && $this->access->eligibleEnrollment($student, $course), 403);
        return $this->workflow->detail($attempt, QuizType::Course);
    }

    private function lockedAttempt(User $student, QuizAttempt $hint): QuizAttempt
    {
        // The first read is a hint. A fresh locked course, quiz and attempt
        // are checked again so no ownership or assignment is trusted from it.
        abort_unless($hint->quiz?->course_id, 403);
        $course = $this->lockEntitlement($student, (int) $hint->quiz->course_id);
        $quiz = Quiz::query()->lockForUpdate()->findOrFail($hint->quiz_id);
        abort_unless($quiz->type === QuizType::Course && (int) $quiz->course_id === (int) $course->id, 409);
        $attempt = QuizAttempt::query()->where('user_id', $student->id)->where('quiz_id', $quiz->id)
            ->lockForUpdate()->findOrFail($hint->id);
        $attempt->setRelation('quiz', $quiz);
        return $attempt;
    }

    public function save(User $student, int $id, int $questionId, mixed $answer): array
    {
        $hint = $this->attempts($student)->with('quiz:id,course_id,type')->findOrFail($id);
        return DB::transaction(fn () => $this->workflow->save($this->lockedAttempt($student, $hint), QuizType::Course, $questionId, $answer), 3);
    }

    public function submit(User $student, int $id): array
    {
        $hint = $this->attempts($student)->with('quiz:id,course_id,type')->findOrFail($id);
        return DB::transaction(fn () => $this->workflow->submit($this->lockedAttempt($student, $hint), QuizType::Course), 3);
    }

    // For DEV 5 AI grading: keep authorization and existing lock order.
    public function withOwnedLockedAttempt(User $student, int $id, \Closure $callback): mixed
    {
        $hint = $this->attempts($student)->with('quiz:id,course_id,type')->findOrFail($id);
        return DB::transaction(fn () => $callback($this->lockedAttempt($student, $hint)), 3);
    }
}
