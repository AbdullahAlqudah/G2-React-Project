<?php

namespace App\Services\Student;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentStatus;
use App\Enums\OrderStatus;
use App\Enums\QuizAttemptStatus;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;

class StudentOverview
{
    // Batch equivalent of DEV 3's eligibleEnrollment() for listings. No payment
    // or enrollment creation here; DEV 2 owns confirmed enrollments.
    public function eligible(
        User $student,
        bool $includeBlocked = false
    ): Builder {
        return Enrollment::query()
            ->where('enrollments.user_id', $student->id)
            ->whereIn('enrollments.status', [
                EnrollmentStatus::Active->value,
                EnrollmentStatus::Completed->value,
            ])
            ->when(! $includeBlocked, function (Builder $query) {
                $query->whereHas('course', function (Builder $course) {
                    $course->where(function (Builder $query) {
                        $query->whereNotIn('status', [
                            CourseStatus::Suspended->value,
                            CourseStatus::PendingApproval->value,
                        ])->orWhere('block_existing_students', false);
                    });
                });
            })
            ->where(fn (Builder $enrollment) => $enrollment->whereNull('order_item_id')
                ->orWhereHas('orderItem', fn (Builder $item) => $item->whereColumn(
                    'order_items.course_id',
                    'enrollments.course_id'
                )->whereHas('order', fn (Builder $order) => $order->where('user_id', $student->id)
                    ->where('status', OrderStatus::Paid->value)
                    ->whereNotNull('paid_at')
                )
                )
            );
    }

    private function validProgress(Builder $progress): Builder
    {
        return $progress->whereHas('lesson.section', fn (Builder $section) => $section
            ->whereColumn('sections.course_id', 'enrollments.course_id'));
    }

    private function started(Builder $query): Builder
    {
        return $query->where(fn (Builder $started) => $started
            ->whereHas('lessonProgress', $this->validProgress(...))
            ->orWhereHas('lastLesson.section', fn (Builder $section) => $section
                ->whereColumn('sections.course_id', 'enrollments.course_id')));
    }

    public function status(Builder $query, ?string $status): Builder
    {
        return match ($status) {
            'completed' => $query->where('enrollments.status', EnrollmentStatus::Completed->value),
            'in_progress' => $this->started($query->where('enrollments.status', EnrollmentStatus::Active->value)),
            'not_started' => $query->where('enrollments.status', EnrollmentStatus::Active->value)
                ->whereDoesntHave('lessonProgress', $this->validProgress(...))
                ->whereDoesntHave('lastLesson.section', fn (Builder $section) => $section
                    ->whereColumn('sections.course_id', 'enrollments.course_id')),
            default => $query,
        };
    }

    public function withCourseDetails(Builder $query): Builder
    {
        return $query->with(['course:id,title,description,thumbnail,level,instructor_id,category_id', 'course.instructor:id,name',
            'course.category:id,name', 'lastLesson.section:id,course_id'])
            ->withCount([
                'lessonProgress as lessons_started' => $this->validProgress(...),
                'lessonProgress as lessons_completed' => fn (Builder $progress) => $this->validProgress($progress)->whereNotNull('completed_at'),
            ])
            ->addSelect(['lessons_total' => Lesson::query()->join('sections', 'sections.id', '=', 'lessons.section_id')
                ->whereColumn('sections.course_id', 'enrollments.course_id')->selectRaw('count(*)')]);
    }

    public function courses(User $student, array $filters)
    {
        $query = $this->status($this->eligible($student), $filters['status'] ?? null);
        $term = trim($filters['search'] ?? '');
        if ($term !== '') {
            // Bound parameters; escape SQL wildcard characters with a portable LIKE escape.
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term).'%';
            $query->whereHas('course', fn (Builder $course) => $course->whereRaw("title LIKE ? ESCAPE '!'", [$pattern]));
        }

        return $this->withCourseDetails($query)
            ->orderByDesc('enrollments.updated_at')->orderByDesc('enrollments.id')
            ->paginate((int) ($filters['per_page'] ?? 9))->withQueryString();
    }

    private function progressRows(User $student): Builder
    {
        return LessonProgress::query()->whereHas('enrollment', fn (Builder $enrollment) => $enrollment
            ->whereIn('enrollments.id', $this->eligible($student)->select('enrollments.id'))
            ->whereExists(fn (QueryBuilder $query) => $query->selectRaw('1')->from('lessons')
                ->join('sections', 'sections.id', '=', 'lessons.section_id')
                ->whereColumn('lessons.id', 'lesson_progress.lesson_id')
                ->whereColumn('sections.course_id', 'enrollments.course_id')));
    }

    public function dashboard(User $student): array
    {
        $base = $this->eligible($student);
        $eligibleCount = (clone $base)->count();
        $completed = $this->status(clone $base, 'completed')->count();
        $inProgress = $this->status(clone $base, 'in_progress')->count();

        $progress = $this->progressRows($student);
        $attempts = QuizAttempt::query()->where('user_id', $student->id)
            ->where('status', QuizAttemptStatus::Graded->value)
            ->whereNotNull('score')->where('total_marks', '>', 0);
        $average = (clone $attempts)->selectRaw('AVG(100.0 * score / total_marks) as average')->first()?->average;
        $recent = (clone $attempts)->with('quiz:id,title,type')
            ->orderByDesc('submitted_at')->orderByDesc('id')->limit(5)->get()
            ->map(fn (QuizAttempt $attempt) => [
                'id' => $attempt->id,
                'title' => $attempt->quiz?->title,
                'type' => $attempt->quiz?->type?->value,
                'percentage' => round((float) $attempt->score / (float) $attempt->total_marks * 100, 1),
                'passed' => $attempt->passed,
                'submitted_at' => $attempt->submitted_at?->toISOString(),
            ])->values();

        $today = now()->startOfDay();
        $chart = [];
        for ($offset = 6; $offset >= 0; $offset--) {
            $day = $today->copy()->subDays($offset);
            $chart[] = [
                'date' => $day->toDateString(),
                'completed_lessons' => (clone $progress)->where('completed_at', '>=', $day)
                    ->where('completed_at', '<', $day->copy()->addDay())->count(),
            ];
        }

        $activity = (clone $progress)->whereNotNull('completed_at')
            ->with(['lesson:id,title', 'enrollment:id,course_id'])
            ->orderByDesc('completed_at')->orderByDesc('id')->limit(6)->get()
            ->map(fn (LessonProgress $row) => [
                'id' => 'lesson-'.$row->id, 'type' => 'lesson_completed',
                'title' => $row->lesson?->title,
                'at' => $row->completed_at?->toISOString(),
                'course_id' => $row->enrollment?->course_id,
            ])->concat($recent->filter(fn (array $row) => $row['submitted_at'])->map(fn (array $row) => [
                'id' => 'quiz-'.$row['id'], 'type' => 'quiz_graded',
                'title' => $row['title'], 'at' => $row['submitted_at'], 'course_id' => null,
            ]))->sortByDesc('at')->take(6)->values();

        $continue = $this->withCourseDetails($this->status(clone $base, 'in_progress'))
            ->orderByDesc('enrollments.updated_at')->orderByDesc('enrollments.id')->limit(3)->get();

        return [
            'statistics' => [
                'enrolled_courses' => $eligibleCount,
                'completed_courses' => $completed,
                'in_progress_courses' => $inProgress,
                'not_started_courses' => $eligibleCount - $completed - $inProgress,
                'completed_lessons' => (clone $progress)->whereNotNull('completed_at')->count(),
                'watched_seconds' => (int) (clone $progress)->sum('watched_seconds'),
                'average_quiz_score' => $average === null ? null : round((float) $average, 1),
                'graded_quizzes' => (clone $attempts)->count(),
            ],
            'chart' => $chart,
            'recent_quiz_results' => $recent,
            'recent_activities' => $activity,
            'continue_learning' => $continue,
            // No synthetic score or assumed roadmap step format. DEV 2/4 handoff in docs.
            'roadmap_progress' => null,
            'career_readiness_score' => null,
        ];
    }
}
