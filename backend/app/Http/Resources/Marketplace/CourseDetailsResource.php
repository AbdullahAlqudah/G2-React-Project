<?php

namespace App\Http\Resources\Marketplace;

use App\Models\Lesson;
use App\Models\Review;
use App\Models\Section;
use App\Services\Marketplace\CourseDetailsService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class CourseDetailsResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $lessons = $this->sections->flatMap(fn (Section $section) => $section->lessons);

        return [
            ...(new CourseCardResource($this->resource))->toArray($request),
            'instructor' => [
                'id' => $this->instructor->id,
                'name' => $this->instructor->name,
                'bio' => $this->instructor->bio,
                'avatar_url' => $this->instructor->avatar ? Storage::disk('public')->url($this->instructor->avatar) : null,
            ],
            'skills' => $this->skills->map->only(['id', 'name']),
            'sections_count' => $this->sections->count(),
            'lessons_count' => $lessons->count(),
            'duration_seconds' => $lessons->sum('duration_seconds'),
            'sections' => $this->sections->map(fn (Section $section) => [
                'id' => $section->id,
                'title' => $section->title,
                'position' => $section->position,
                'lessons' => $section->lessons->map(fn (Lesson $lesson) => $lesson->only(['id', 'title', 'position', 'duration_seconds', 'is_preview'])),
            ]),
            'related_courses' => CourseCardResource::collection(app(CourseDetailsService::class)->related($this->resource)),
            'reviews_count' => $this->reviews_count,
            'reviews' => $this->reviews->map(fn (Review $review) => [
                'id' => $review->id,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at?->toIso8601String(),
            ]),
        ];
    }
}
