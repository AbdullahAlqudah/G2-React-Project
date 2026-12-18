<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Course;
use App\Models\Enrollment;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    // Retrieve administrator dashboard statistics.
    public function index()
    {
        return response()->json([
            'data' => [
                'statistics' => $this->statistics(),
                'monthly_revenue' => $this->monthlyRevenue(),
                'user_growth' => $this->userGrowth(),
                'top_courses' => $this->topCourses(),
                'top_instructors' => $this->topInstructors(),
                'recent_activities' => $this->recentActivities(),
            ],
        ]);
    }

    // Retrieve platform statistics.
    private function statistics(): array
    {
        return [
            'total_users' => User::count(),

            'total_students' => User::where(
                'role',
                'student'
            )->count(),

            'total_instructors' => User::where(
                'role',
                'instructor'
            )->count(),

            'approved_instructors' => User::where(
                'role',
                'instructor'
            )->where('instructor_status', 'approved')->count(),

            'pending_instructors' => User::where(
                'role',
                'instructor'
            )->where('instructor_status', 'pending')->count(),

            'blocked_users' => User::where(
                'status',
                'blocked'
            )->count(),

            'total_courses' => Course::count(),

            'published_courses' => Course::where(
                'status',
                'published'
            )->count(),

            'suspended_courses' => Course::where(
                'status',
                'suspended'
            )->count(),

            'total_enrollments' => Enrollment::count(),

            'total_revenue' => DB::table('orders')
                ->where('status', 'paid')
                ->whereNotNull('paid_at')
                ->selectRaw('currency, SUM(total) as total')
                ->groupBy('currency')
                ->get(),
        ];
    }

    // Retrieve monthly revenue for the last 12 months.
    private function monthlyRevenue(): array
    {
        $result = [];
        $start = now()->startOfMonth()->subMonths(11);

        for ($i = 0; $i < 12; $i++) {

            $month = $start->copy()->addMonths($i);
            $nextMonth = $month->copy()->addMonth();

            $revenue = DB::table('orders')
                ->where('status', 'paid')
                ->where('paid_at', '>=', $month)
                ->where('paid_at', '<', $nextMonth)
                ->selectRaw('currency, SUM(total) as total')
                ->groupBy('currency')
                ->get();

            $result[] = [
                'month' => $month->format('Y-m'),
                'revenue' => $revenue,
            ];
        }

        return $result;
    }

    // Retrieve monthly user registrations.
    private function userGrowth(): array
    {
        $result = [];
        $start = now()->startOfMonth()->subMonths(11);

        for ($i = 0; $i < 12; $i++) {

            $month = $start->copy()->addMonths($i);
            $nextMonth = $month->copy()->addMonth();

            $users = User::query()
                ->withTrashed()
                ->where('created_at', '>=', $month)
                ->where('created_at', '<', $nextMonth);

            $result[] = [
                'month' => $month->format('Y-m'),

                'students' => (clone $users)
                    ->where('role', 'student')
                    ->count(),

                'instructors' => (clone $users)
                    ->where('role', 'instructor')
                    ->count(),

                'total' => (clone $users)->count(),
            ];
        }

        return $result;
    }

    // Retrieve courses ranked by enrollment count.
    private function topCourses()
    {
        return Course::query()
            ->select([
                'id',
                'title',
                'instructor_id',
                'price',
                'status',
            ])
            ->with('instructor:id,name')
            ->withCount('enrollments')
            ->orderByDesc('enrollments_count')
            ->orderBy('id')
            ->limit(5)
            ->get();
    }

    // Retrieve instructors ranked by enrollment count.
    private function topInstructors()
    {
        return DB::table('users')
            ->leftJoin('courses', function ($join) {
                $join->on(
                    'users.id',
                    '=',
                    'courses.instructor_id'
                )->whereNull('courses.deleted_at');
            })
            ->leftJoin(
                'enrollments',
                'courses.id',
                '=',
                'enrollments.course_id'
            )
            ->where('users.role', 'instructor')
            ->whereNull('users.deleted_at')
            ->select([
                'users.id',
                'users.name',
            ])
            ->selectRaw(
                'COUNT(DISTINCT courses.id) as courses_count'
            )
            ->selectRaw(
                'COUNT(DISTINCT enrollments.id) as enrollments_count'
            )
            ->groupBy('users.id', 'users.name')
            ->orderByDesc('enrollments_count')
            ->orderBy('users.id')
            ->limit(5)
            ->get();
    }

    // Retrieve recent platform activities.
    private function recentActivities(): array
    {
        $users = User::query()
            ->latest('created_at')
            ->limit(10)
            ->get(['id', 'name', 'role', 'created_at'])
            ->map(fn ($user) => [
                'type' => 'user_registered',
                'reference_id' => $user->id,
                'description' => $user->name . ' registered.',
                'created_at' => $user->created_at?->toISOString(),
            ]);

        $courses = Course::query()
            ->latest('created_at')
            ->limit(10)
            ->get(['id', 'title', 'created_at'])
            ->map(fn ($course) => [
                'type' => 'course_created',
                'reference_id' => $course->id,
                'description' => $course->title . ' was created.',
                'created_at' => $course->created_at?->toISOString(),
            ]);

        $orders = DB::table('orders')
            ->where('status', 'paid')
            ->whereNotNull('paid_at')
            ->orderByDesc('paid_at')
            ->limit(10)
            ->get()
            ->map(fn ($order) => [
                'type' => 'payment_completed',
                'reference_id' => $order->id,
                'description' => 'Order #' . $order->id . ' was paid.',
                'created_at' => \Illuminate\Support\Carbon::parse(
                    $order->paid_at
                )->toISOString(),
            ]);

        return collect($users->all())
            ->concat($courses->all())
            ->concat($orders->all())
            ->sortByDesc('created_at')
            ->take(10)
            ->values()
            ->all();
    }
}