<?php

namespace App\Services\Marketplace;

use App\Models\Course;
use Illuminate\Database\Eloquent\Builder;

class CourseDetailsService
{
    public function __construct(private CourseCatalogService $catalog) {}

    public function show(string $courseId): Course
    {
        return $this->catalog->cardQuery()
            ->with([
                'instructor:id,name,bio,avatar',
                'skills' => fn ($skills) => $skills->select('skills.id', 'skills.name')->orderBy('skills.name')->orderBy('skills.id'),
                'sections' => fn ($sections) => $sections->select('id', 'course_id', 'title', 'position')->orderBy('position')->orderBy('id'),
                'sections.lessons' => fn ($lessons) => $lessons->select('id', 'section_id', 'title', 'position', 'duration_seconds', 'is_preview')->orderBy('position')->orderBy('id'),
                'reviews' => fn ($reviews) => $reviews->visible()->select('id', 'course_id', 'rating', 'comment', 'created_at')->latest()->orderByDesc('id')->limit(10),
            ])
            ->withCount(['reviews as reviews_count' => fn (Builder $reviews) => $reviews->visible()])
            ->findOrFail($courseId);
    }

    public function related(Course $course)
    {
        return $this->catalog->cardQuery()
            ->where('category_id', $course->category_id)
            ->where('id', '!=', $course->id)
            ->orderByDesc('rating')->orderByDesc('id')->limit(3)->get();
    }
}
