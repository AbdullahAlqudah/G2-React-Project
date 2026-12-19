<?php

namespace App\Http\Controllers\Api\Instructor;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentStatus;
use App\Enums\OrderStatus;
use App\Enums\QuizAttemptStatus;
use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\QuizAttempt;
use App\Models\Review;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ReportingController extends Controller
{
    public function dashboard(Request $request): array
    {
        $id = $request->user()->id;
        $courses = Course::query()->where('instructor_id', $id);
        $enrollments = $this->enrollments($id);
        $reviews = $this->visibleReviews($id);
        $earnings = $this->paidItems($id);
        $attempts = QuizAttempt::query()->where('status', QuizAttemptStatus::Graded)->where('total_marks', '>', 0)
            ->whereHas('quiz.course', fn ($query) => $query->where('instructor_id', $id));

        $months = collect(range(5, 0))->map(function (int $offset) use ($earnings, $attempts, $enrollments): array {
            $month = now()->startOfMonth()->subMonths($offset);
            $next = $month->copy()->addMonth();

            return [
                'month' => $month->format('Y-m'),
                'enrollments' => (clone $enrollments)->where('status', '!=', EnrollmentStatus::Revoked)
                    ->where('created_at', '>=', $month)->where('created_at', '<', $next)->count(),
                'earnings' => (clone $earnings)->where('orders.paid_at', '>=', $month)->where('orders.paid_at', '<', $next)
                    ->selectRaw('orders.currency, SUM(order_items.price) as total')->groupBy('orders.currency')->get(),
                'average_score' => (clone $attempts)->where('submitted_at', '>=', $month)->where('submitted_at', '<', $next)
                    ->selectRaw('ROUND(AVG(100.0 * score / total_marks), 2) AS average_score')->value('average_score'),
            ];
        });

        return ['data' => [
            'total_courses' => (clone $courses)->count(),
            'published_courses' => (clone $courses)->where('status', CourseStatus::Published)->count(),
            'draft_courses' => (clone $courses)->where('status', CourseStatus::Draft)->count(),
            'total_students' => (clone $enrollments)->where('status', '!=', EnrollmentStatus::Revoked)->distinct()->count('user_id'),
            'total_enrollments' => (clone $enrollments)->where('status', '!=', EnrollmentStatus::Revoked)->count(),
            'total_earnings' => (clone $earnings)->selectRaw('orders.currency, SUM(order_items.price) AS total')->groupBy('orders.currency')->get(),
            'average_rating' => (clone $reviews)->avg('rating'),
            'months' => $months,
            'recent_enrollments' => $enrollments->with(['user:id,name', 'course:id,title'])
                ->where('status', '!=', EnrollmentStatus::Revoked)->latest('id')->limit(5)->get(['id', 'user_id', 'course_id', 'status', 'created_at']),
            'recent_reviews' => $reviews->with(['user:id,name', 'course:id,title'])->latest('id')->limit(5)
                ->get(['id', 'user_id', 'course_id', 'rating', 'comment', 'created_at']),
        ]];
    }

    public function students(Request $request)
    {
        $data = $request->validate([
            'course_id' => ['nullable', 'integer'],
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $lessonCount = Lesson::query()->selectRaw('COUNT(*)')
            ->whereHas('section', fn ($query) => $query->whereColumn('sections.course_id', 'enrollments.course_id'));
        $lastQuizScore = QuizAttempt::query()->selectRaw('ROUND(100.0 * score / total_marks, 0)')
            ->where('status', QuizAttemptStatus::Graded)->where('total_marks', '>', 0)
            ->whereColumn('quiz_attempts.user_id', 'enrollments.user_id')
            ->whereHas('quiz', fn ($query) => $query->whereColumn('quizzes.course_id', 'enrollments.course_id'))
            ->latest('submitted_at')->latest('id')->limit(1);

        return $this->enrollments($request->user()->id)
            ->select(['id', 'user_id', 'course_id', 'status', 'created_at', 'completed_at'])
            ->addSelect(['total_lessons' => $lessonCount, 'last_quiz_score' => $lastQuizScore])
            ->with(['user:id,name', 'course:id,title'])
            ->withCount(['lessonProgress as completed_lessons' => fn ($query) => $query->whereNotNull('completed_at')])
            ->when($data['course_id'] ?? null, fn ($query, $id) => $query->where('course_id', $id))
            ->when($data['search'] ?? null, fn ($query, $name) => $query->whereHas('user', fn ($users) => $users->where('name', 'like', "%{$name}%")))
            ->latest('id')->paginate(15)->withQueryString();
    }

    public function student(Enrollment $enrollment): array
    {
        $course = $enrollment->course;
        abort_unless($course, 404);
        Gate::authorize('manage', $course);
        $lessons = Lesson::query()->whereHas('section', fn ($query) => $query->where('course_id', $course->id))
            ->orderBy('section_id')->orderBy('position')->orderBy('id')->get(['id', 'title']);
        $progress = $enrollment->lessonProgress()->get(['lesson_id', 'completed_at', 'watched_seconds'])->keyBy('lesson_id');

        return ['data' => [
            'enrollment' => $enrollment->only(['id', 'status', 'created_at', 'completed_at']),
            'student' => $enrollment->user?->only(['id', 'name']),
            'course' => $course->only(['id', 'title']),
            'lessons' => $lessons->map(fn (Lesson $lesson) => [
                ...$lesson->only(['id', 'title']),
                'completed_at' => $progress->get($lesson->id)?->completed_at,
                'watched_seconds' => $progress->get($lesson->id)?->watched_seconds ?? 0,
            ]),
            'completed_lessons' => $lessons->filter(fn (Lesson $lesson) => $progress->get($lesson->id)?->completed_at)->count(),
            'total_lessons' => $lessons->count(),
            'attempts' => QuizAttempt::query()->where('user_id', $enrollment->user_id)
                ->whereHas('quiz', fn ($query) => $query->where('course_id', $course->id))->with('quiz:id,title')
                ->latest('id')->paginate(15, ['id', 'quiz_id', 'score', 'total_marks', 'passed', 'status', 'started_at', 'submitted_at']),
        ]];
    }

    public function earnings(Request $request): array
    {
        $dates = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => array_filter(['nullable', 'date_format:Y-m-d', $request->filled('from') ? 'after_or_equal:from' : null]),
            'course_id' => ['nullable', 'integer'],
        ]);

        $items = $this->paidItems($request->user()->id)
            ->when($dates['from'] ?? null, fn ($query, $from) => $query->whereDate('orders.paid_at', '>=', $from))
            ->when($dates['to'] ?? null, fn ($query, $to) => $query->whereDate('orders.paid_at', '<=', $to))
            ->when($dates['course_id'] ?? null, fn ($query, $id) => $query->where('courses.id', $id));

        return [
            'data' => (clone $items)->select('order_items.id', 'courses.id as course_id', 'courses.title', 'orders.paid_at',
                'orders.currency', 'order_items.price')->orderByDesc('orders.paid_at')->orderByDesc('order_items.id')
                ->paginate(15)->withQueryString(),
            'per_course' => $items->selectRaw('courses.id as course_id, courses.title, orders.currency, SUM(order_items.price) as total,
                COUNT(*) as sales_count, MIN(order_items.price) as min_price, MAX(order_items.price) as max_price')
                ->groupBy('courses.id', 'courses.title', 'orders.currency')->orderBy('courses.title')->get(),
        ];
    }

    public function reviews(Request $request): array
    {
        $filters = $request->validate([
            'kind' => ['sometimes', Rule::in(['course', 'instructor'])],
            'course_id' => ['nullable', 'integer'],
        ]);
        $query = $this->visibleReviews($request->user()->id)
            ->when(($filters['kind'] ?? null) === 'course', fn ($query) => $query->whereNotNull('course_id'))
            ->when(($filters['kind'] ?? null) === 'instructor', fn ($query) => $query->whereNull('course_id'))
            ->when($filters['course_id'] ?? null, fn ($query, $id) => $query->where('course_id', $id));

        return [
            'average_rating' => (clone $query)->avg('rating'),
            'data' => $query->with(['user:id,name', 'course:id,title'])->latest('id')
                ->paginate(15, ['id', 'user_id', 'course_id', 'rating', 'comment', 'created_at'])->withQueryString(),
        ];
    }

    private function enrollments(int $instructorId): Builder
    {
        return Enrollment::query()->whereHas('course', fn ($query) => $query->where('instructor_id', $instructorId));
    }

    private function visibleReviews(int $instructorId): Builder
    {
        return Review::query()->visible()->where(fn ($query) => $query
            ->whereHas('course', fn ($course) => $course->where('instructor_id', $instructorId))
            ->orWhere(fn ($instructor) => $instructor->whereNull('course_id')->where('instructor_id', $instructorId)));
    }

    private function paidItems(int $instructorId): \Illuminate\Database\Query\Builder
    {
        return DB::table('order_items')->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('courses', 'courses.id', '=', 'order_items.course_id')
            ->where('courses.instructor_id', $instructorId)->where('orders.status', OrderStatus::Paid->value)
            ->whereNotNull('orders.paid_at');
    }
}
