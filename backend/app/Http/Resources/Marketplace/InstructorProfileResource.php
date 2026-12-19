<?php

namespace App\Http\Resources\Marketplace;

use App\Models\Review;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class InstructorProfileResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $instructor = $this['instructor'];
        $courses = $this['courses'];

        return [
            'id' => $instructor->id,
            'name' => $instructor->name,
            'bio' => $instructor->bio,
            'avatar_url' => $instructor->avatar ? Storage::disk('public')->url($instructor->avatar) : null,
            'rating' => $instructor->rating === null ? null : round((float) $instructor->rating, 1),
            'reviews_count' => $instructor->reviews_count,
            'courses_count' => $courses->total(),
            'students_count' => $this['studentsCount'],
            'courses' => CourseCardResource::collection($courses->getCollection()),
            'courses_meta' => [
                'current_page' => $courses->currentPage(),
                'last_page' => $courses->lastPage(),
                'per_page' => $courses->perPage(),
                'total' => $courses->total(),
            ],
            'reviews' => $this['reviews']->map(fn (Review $review) => [
                'id' => $review->id,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at?->toIso8601String(),
            ]),
        ];
    }
}
