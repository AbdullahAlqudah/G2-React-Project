<?php

namespace App\Services\Marketplace;

use App\Models\CareerPath;
use App\Models\Category;
use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class LandingPageService
{
    public function getLandingPage(?int $categoryId = null): array
    {
        return [
            'featured_courses' => $this->featuredCourses($categoryId),
            'categories' => $this->popularCategories(),
            'top_instructors' => $this->topInstructors(),
            'career_paths' => CareerPath::query()
                ->with('skills:id,name')
                ->orderBy('title')->limit(6)
                ->get(['id', 'title', 'description']),
            'testimonials' => $this->testimonials(),
        ];
    }

    private function publicCourses(Builder $courses): Builder
    {
        return $courses->published()->whereHas(
            'instructor',
            fn (Builder $users) => $users->active()->approvedInstructors()
        );
    }

    private function featuredCourses(?int $categoryId): Collection
    {
        return $this->publicCourses(Course::query())
            ->select(['id', 'title', 'description', 'level', 'price', 'thumbnail', 'category_id', 'instructor_id'])
            ->with(['category:id,name', 'instructor:id,name'])
            ->withAvg(['reviews as rating' => fn (Builder $reviews) => $reviews->visible()], 'rating')
            ->when($categoryId !== null, fn (Builder $courses) => $courses->where('category_id', $categoryId))
            ->latest()->orderByDesc('id')
            ->limit(6)->get();
    }

    private function popularCategories(): Collection
    {
        return Category::query()->select(['id', 'name'])
            ->whereHas('courses', $this->publicCourses(...))
            ->withCount(['courses' => $this->publicCourses(...)])
            ->orderByDesc('courses_count')->orderBy('name')
            ->limit(8)->get();
    }

    private function topInstructors(): Collection
    {
        $published = fn (Builder $courses) => $courses->published();

        return User::query()->active()->approvedInstructors()
            ->select(['id', 'name', 'avatar'])
            ->whereHas('courses', $published)
            ->withCount(['courses' => $published])
            ->orderByDesc('courses_count')->orderBy('id')
            ->limit(4)->get();
    }

    private function testimonials(): Collection
    {
        return Review::query()->visible()
            ->whereNull('instructor_id')
            ->whereRaw("TRIM(comment) <> ''")
            ->whereHas('course', $this->publicCourses(...))
            ->with('course:id,title')
            ->latest()->orderByDesc('id')
            ->limit(3)->get(['course_id', 'comment', 'rating']);
    }
}
