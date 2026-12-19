<?php

namespace App\Services\Student;

use App\Enums\EnrollmentStatus;
use App\Enums\QuizAttemptStatus;
use App\Enums\QuizType;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StudentCourseCompletion
{
    public function __construct(
        private readonly InstructorContentAccess $access,
        private readonly StudentOverview $overview,
    ) {}

    private function lockEntitlement(User $student, Course $course): Enrollment
    {
        $course = Course::query()->lockForUpdate()->findOrFail($course->id);
        $enrollment = Enrollment::query()->where('course_id', $course->id)
            ->where('user_id', $student->id)->lockForUpdate()->first();
        abort_unless($enrollment, 403);
        if ($enrollment->order_item_id !== null) {
            $item = OrderItem::query()->lockForUpdate()->find($enrollment->order_item_id);
            abort_unless($item && Order::query()->lockForUpdate()->find($item->order_id), 403);
        }
        $eligible = $this->access->eligibleEnrollment($student, $course);
        abort_unless($eligible && $eligible->is($enrollment), 403);

        return $enrollment;
    }

    private function requirements(Enrollment $enrollment): array
    {
        $lessons = Lesson::query()->whereHas('section', fn (Builder $section) => $section->where('course_id', $enrollment->course_id));
        $total = (clone $lessons)->count();
        $completed = $enrollment->lessonProgress()->whereNotNull('completed_at')
            ->whereIn('lesson_id', $lessons->select('id'))->count();

        // Published course quizzes are required, including quizzes attached to
        // lessons. Exclude inconsistent links to a different course's lessons.
        $quizzes = Quiz::query()->where('course_id', $enrollment->course_id)
            ->where('type', QuizType::Course->value)->where('is_published', true)
            ->where(fn (Builder $quiz) => $quiz->whereNull('lesson_id')->orWhereHas('lesson.section',
                fn (Builder $section) => $section->whereColumn('sections.course_id', 'quizzes.course_id')));
        $quizTotal = (clone $quizzes)->count();
        $passedIds = QuizAttempt::query()->where('user_id', $enrollment->user_id)
            ->where('status', QuizAttemptStatus::Graded->value)->where('passed', true)
            ->whereNotNull('score')->where('total_marks', '>', 0)
            ->whereColumn('score', '<=', 'total_marks')->where('score', '>=', 0)
            ->select('quiz_id');
        $passed = (clone $quizzes)->whereIn('id', $passedIds)->count();
        $done = $enrollment->status === EnrollmentStatus::Completed && $enrollment->completed_at !== null;
        $ready = $total > 0 && $completed === $total && $passed === $quizTotal;
        $issued = $done && $enrollment->certificate_code !== null && $enrollment->certificate_issued_at !== null;

        return [
            'course_id' => $enrollment->course_id, 'lessons_total' => $total,
            'lessons_completed' => $completed, 'required_quizzes' => $quizTotal, 'passed_quizzes' => $passed,
            'status' => $enrollment->status->value, 'completed_at' => $enrollment->completed_at?->toISOString(),
            'can_complete' => ! $done && $ready,
            // Completion is a historical achievement; new content does not revoke it.
            'can_issue_certificate' => $done && ! $issued,
            'certificate_code' => $issued ? $enrollment->certificate_code : null,
        ];
    }

    public function show(User $student, Course $course): array
    {
        $enrollment = $this->access->eligibleEnrollment($student, $course);
        abort_unless($enrollment, 403);

        return $this->requirements($enrollment);
    }

    public function complete(User $student, Course $course): array
    {
        return DB::transaction(function () use ($student, $course): array {
            $enrollment = $this->lockEntitlement($student, $course);
            if ($enrollment->status !== EnrollmentStatus::Completed || ! $enrollment->completed_at) {
                if (! $this->requirements($enrollment)['can_complete']) {
                    throw ValidationException::withMessages(['course' => 'Complete all lessons and pass all required quizzes first.']);
                }
                $enrollment->update(['status' => EnrollmentStatus::Completed, 'completed_at' => now()]);
            }

            return $this->requirements($enrollment);
        }, 3);
    }

    private function certificate(Enrollment $enrollment, User $student): array
    {
        $enrollment->loadMissing('course:id,title');

        return [
            'code' => $enrollment->certificate_code,
            'student_name' => $student->name,
            'course_id' => $enrollment->course_id,
            'course_title' => $enrollment->course->title,
            'completed_at' => $enrollment->completed_at->toISOString(),
            'issued_at' => $enrollment->certificate_issued_at->toISOString(),
        ];
    }

    public function issue(User $student, Course $course): array
    {
        return DB::transaction(function () use ($student, $course): array {
            $enrollment = $this->lockEntitlement($student, $course);
            if ($enrollment->status !== EnrollmentStatus::Completed || $enrollment->completed_at === null) {
                throw ValidationException::withMessages(['course' => 'Complete the course before issuing a certificate.']);
            }
            if ($enrollment->certificate_code === null || $enrollment->certificate_issued_at === null) {
                $enrollment->update([
                    'certificate_code' => $enrollment->certificate_code ?? (string) Str::uuid(),
                    'certificate_issued_at' => $enrollment->certificate_issued_at ?? now(),
                ]);
            }

            return $this->certificate($enrollment, $student);
        }, 3);
    }

    private function issued(User $student): Builder
    {
        return $this->overview->eligible(
            $student,
            includeBlocked: true
        )
            ->where(
                'enrollments.status',
                EnrollmentStatus::Completed->value
            )
            ->whereNotNull('completed_at')
            ->whereNotNull('certificate_code')
            ->whereNotNull('certificate_issued_at');
    }

    public function certificates(User $student): array
    {
        $page = $this->issued($student)->with('course:id,title')
            ->orderByDesc('certificate_issued_at')->orderByDesc('id')->paginate(12);

        return [
            'data' => $page->getCollection()->map(fn (Enrollment $enrollment) => $this->certificate($enrollment, $student))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ];
    }

    public function findCertificate(User $student, string $code): array
    {
        return $this->certificate($this->issued($student)->where('certificate_code', $code)->firstOrFail(), $student);
    }
}
