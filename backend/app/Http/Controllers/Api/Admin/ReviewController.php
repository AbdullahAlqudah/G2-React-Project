<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Review;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    // Retrieve reviews with search and filters.
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'is_hidden' => ['sometimes', 'boolean'],
            'course_id' => ['nullable', 'integer', 'exists:courses,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = DB::table('reviews')
            ->leftJoin('users', 'reviews.user_id', '=', 'users.id')
            ->leftJoin('courses', 'reviews.course_id', '=', 'courses.id')
            ->select([
                'reviews.id',
                'reviews.user_id',
                'reviews.course_id',
                'reviews.instructor_id',
                'reviews.rating',
                'reviews.comment',
                'reviews.is_hidden',
                'reviews.created_at',
                'users.name as student_name',
                'courses.title as course_title',
            ]);

        // Search reviews by student, course or comment.
        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                $query->where('users.name', 'like', "%{$search}%")
                    ->orWhere('courses.title', 'like', "%{$search}%")
                    ->orWhere('reviews.comment', 'like', "%{$search}%");
            });
        }

        // Filter reviews by rating.
        if (isset($filters['rating'])) {
            $query->where('reviews.rating', $filters['rating']);
        }

        // Filter visible or hidden reviews.
        if (isset($filters['is_hidden'])) {
            $query->where('reviews.is_hidden', $filters['is_hidden']);
        }

        // Filter reviews by course.
        if (!empty($filters['course_id'])) {
            $query->where('reviews.course_id', $filters['course_id']);
        }

        return response()->json(
            $query->orderByDesc('reviews.id')
                ->paginate($filters['per_page'] ?? 15)
                ->withQueryString()
        );
    }

    // Retrieve review details.
    public function show(Review $review)
    {
        return response()->json([
            'data' => $review,
        ]);
    }

    // Hide an inappropriate review.
    public function hide(Review $review)
    {
        $review->is_hidden = true;
        $review->save();

        return response()->json([
            'message' => 'Review hidden successfully.',
            'data' => $review->refresh(),
        ]);
    }

    // Restore a previously hidden review.
    public function restore(Review $review)
    {
        $review->is_hidden = false;
        $review->save();

        return response()->json([
            'message' => 'Review restored successfully.',
            'data' => $review->refresh(),
        ]);
    }
}