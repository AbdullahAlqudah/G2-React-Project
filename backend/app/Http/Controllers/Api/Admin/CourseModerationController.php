<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Events\CoursePublished;
use App\Events\CourseUnpublished;
use App\Http\Controllers\Controller;
use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CourseModerationController extends Controller
{
    // Retrieve courses with search, filters and pagination.
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::enum(CourseStatus::class)],
            'level' => ['nullable', Rule::enum(CourseLevel::class)],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'instructor_id' => ['nullable', 'integer', 'exists:users,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Course::query()
            ->with([
                'instructor:id,name,email',
                'category:id,name',
            ])
            ->withCount([
                'enrollments',
                'sections',
                'reviews',
            ]);

        // Search by title, description or instructor.
        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhereHas('instructor', function ($query) use ($search) {
                        $query->where('name', 'like', "%{$search}%");
                    });
            });
        }

        // Filter by course status.
        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        // Filter by difficulty level.
        if (!empty($filters['level'])) {
            $query->where('level', $filters['level']);
        }

        // Filter by category.
        if (!empty($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }

        // Filter by instructor.
        if (!empty($filters['instructor_id'])) {
            $query->where('instructor_id', $filters['instructor_id']);
        }

        return response()->json(
            $query->latest('id')
                ->paginate($filters['per_page'] ?? 15)
                ->withQueryString()
        );
    }

    // Retrieve course details.
    public function show(Course $course)
    {
        $course->load([
            'instructor:id,name,email',
            'category:id,name',
            'skills',
            'sections',
        ]);

        $course->loadCount([
            'enrollments',
            'sections',
            'reviews',
            'quizzes',
        ]);

        return response()->json([
            'data' => $course,
        ]);
    }

    // Suspend a published course.
    public function suspend(Course $course)
    {
        return $this->changeStatus(
            $course,
            CourseStatus::Published,
            CourseStatus::Suspended,
            'Course suspended successfully.'
        );
    }

    // Restore a suspended course.
    public function restore(Course $course)
    {
        return $this->changeStatus(
            $course,
            CourseStatus::Suspended,
            CourseStatus::Published,
            'Course restored successfully.'
        );
    }

    // Safely change the course status.
    private function changeStatus(
        Course $course,
        CourseStatus $expectedStatus,
        CourseStatus $newStatus,
        string $message
    ) {
        $updatedCourse = DB::transaction(function () use (
            $course,
            $expectedStatus,
            $newStatus
        ) {
            $course = Course::query()
                ->lockForUpdate()
                ->findOrFail($course->id);

            abort_if(
                $course->status !== $expectedStatus,
                409,
                'Invalid course status transition.'
            );

            $course->update([
                'status' => $newStatus,
            ]);

            // DEV 2 invalidates catalog caches for DEV 1 suspension and restoration after the status commits.
            event($newStatus === CourseStatus::Published
                ? new CoursePublished($course->id)
                : new CourseUnpublished($course->id));

            return $course->refresh();
        });

        return response()->json([
            'message' => $message,
            'data' => $updatedCourse,
        ]);
    }
}
