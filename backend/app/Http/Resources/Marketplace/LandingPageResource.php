<?php

namespace App\Http\Resources\Marketplace;

use App\Models\CareerPath;
use App\Models\Category;
use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class LandingPageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $disk = Storage::disk('public');

        return [
            'featured_courses' => $this['featured_courses']->map(fn (Course $course) => [
                'id' => $course->id,
                'title' => $course->title,
                'description' => $course->description,
                'level' => $course->level->value,
                'price' => $course->price,
                'rating' => $course->rating === null ? null : round((float) $course->rating, 1),
                'thumbnail_url' => $course->thumbnail ? $disk->url($course->thumbnail) : null,
                'category' => $course->category->only(['id', 'name']),
                'instructor' => $course->instructor->only(['id', 'name']),
            ]),
            'categories' => $this['categories']->map(
                fn (Category $category) => $category->only(['id', 'name', 'courses_count'])
            ),
            'top_instructors' => $this['top_instructors']->map(fn (User $instructor) => [
                'id' => $instructor->id,
                'name' => $instructor->name,
                'courses_count' => $instructor->courses_count,
                'avatar_url' => $instructor->avatar ? $disk->url($instructor->avatar) : null,
            ]),
            'career_paths' => $this['career_paths']->map(fn (CareerPath $path) => [
                'id' => $path->id,
                'title' => $path->title,
                'description' => $path->description,
                'skills' => $path->skills->pluck('name')->sort()->values(),
            ]),
            'testimonials' => $this['testimonials']->map(fn (Review $review) => [
                'course_title' => $review->course->title,
                'rating' => $review->rating,
                'comment' => $review->comment,
            ]),
        ];
    }
}
