<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Enums\OrderStatus;
use App\Events\CoursePublished;
use App\Events\CourseUnpublished;
use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\OrderItem;
use App\Services\Learning\InstructorContentAccess;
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
        if (! empty($filters['search'])) {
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
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        // Filter by difficulty level.
        if (! empty($filters['level'])) {
            $query->where('level', $filters['level']);
        }

        // Filter by category.
        if (! empty($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }

        // Filter by instructor.
        if (! empty($filters['instructor_id'])) {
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
    public function suspend(Request $request, Course $course)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:2000'],
            'block_existing_students' => ['required', 'boolean'],
        ]);

        $course = DB::transaction(function () use ($course, $data) {
            $locked = Course::query()
                ->lockForUpdate()
                ->findOrFail($course->id);

            abort_unless(
                $locked->status === CourseStatus::Published,
                409,
                'Only published courses can be suspended.'
            );

            $locked->forceFill([
                'status' => CourseStatus::Suspended,
                'suspension_reason' => $data['reason'],
                'block_existing_students' => $data['block_existing_students'],
                'suspended_at' => now(),
                'approval_requested_at' => null,
                'approval_rejection_reason' => null,
                'moderation_version' => $locked->moderation_version + 1,
            ])->save();
            OrderItem::query()
                ->where('course_id', $locked->id)
                ->whereNull('invalidated_at')
                ->whereHas('order', function ($query) {
                    $query->where('status', OrderStatus::Pending);
                })
                ->update([
                    'invalidated_at' => $locked->suspended_at,
                ]);

            event(new CourseUnpublished($locked->id));

            return $locked->refresh();
        });

        return response()->json([
            'message' => 'Course suspended successfully.',
            'data' => $course,
        ]);
    }

    public function approve(Course $course)
    {
        $course = DB::transaction(function () use ($course) {
            $locked = Course::query()
                ->lockForUpdate()
                ->findOrFail($course->id);

            abort_unless(
                $locked->status === CourseStatus::PendingApproval,
                409,
                'This course has no pending approval request.'
            );

            abort_unless(
                $locked->sections()->whereHas('lessons')->exists(),
                422,
                'The course must contain at least one lesson.'
            );
            abort_unless(
                $locked->instructor()
                    ->where(
                        app(InstructorContentAccess::class)
                            ->approvedInstructor(...)
                    )
                    ->exists(),
                409,
                'The instructor must be active and approved.'
            );
            $locked->forceFill([
                'status' => CourseStatus::Published,
                'suspension_reason' => null,
                'block_existing_students' => false,
                'suspended_at' => null,
                'approval_requested_at' => null,
                'approval_rejection_reason' => null,
            ])->save();

            event(new CoursePublished($locked->id));

            return $locked->refresh();
        });

        return response()->json([
            'message' => 'Course approved successfully.',
            'data' => $course,
        ]);
    }

    public function reject(Request $request, Course $course)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        $course = DB::transaction(function () use ($course, $data) {
            $locked = Course::query()
                ->lockForUpdate()
                ->findOrFail($course->id);

            abort_unless(
                $locked->status === CourseStatus::PendingApproval,
                409,
                'This course has no pending approval request.'
            );

            $locked->forceFill([
                'status' => CourseStatus::Suspended,
                'approval_rejection_reason' => $data['reason'],
                'approval_requested_at' => null,
            ])->save();

            return $locked->refresh();
        });

        return response()->json([
            'message' => 'Course approval rejected.',
            'data' => $course,
        ]);
    }
}
