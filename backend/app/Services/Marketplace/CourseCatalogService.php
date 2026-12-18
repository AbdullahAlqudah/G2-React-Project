<?php

namespace App\Services\Marketplace;

use App\Models\Category;
use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

class CourseCatalogService
{
    public function publicCourses(Builder $courses): Builder
    {
        return $courses->published()->whereHas(
            'instructor',
            fn (Builder $users) => $users->active()->approvedInstructors()
        );
    }

    public function cardQuery(): Builder
    {
        return $this->publicCourses(Course::query())
            ->select(['id', 'title', 'description', 'level', 'price', 'thumbnail', 'category_id', 'instructor_id'])
            ->with(['category:id,name', 'instructor:id,name'])
            ->withAvg(['reviews as rating' => fn (Builder $reviews) => $reviews->visible()], 'rating');
    }

    public function listing(array $filters): LengthAwarePaginator
    {
        $query = $this->cardQuery();
        $search = trim($filters['search'] ?? '');

        if ($search !== '') {
            // Escape LIKE wildcards so a search for "%" matches that literal character.
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search)).'%';
            $query->where(function (Builder $courses) use ($pattern) {
                $courses->whereRaw("LOWER(title) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(description) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('instructor', fn (Builder $users) => $users->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern]));
            });
        }

        foreach (['category_id', 'instructor_id', 'level'] as $column) {
            if (isset($filters[$column])) {
                $query->where($column, $filters[$column]);
            }
        }

        if (($filters['price_type'] ?? null) === 'free') {
            $query->free();
        } elseif (($filters['price_type'] ?? null) === 'paid') {
            $query->paid();
        }

        if (isset($filters['min_price'])) {
            $query->where('price', '>=', $filters['min_price']);
        }

        if (isset($filters['max_price'])) {
            $query->where('price', '<=', $filters['max_price']);
        }

        if (isset($filters['min_rating'])) {
            $average = Review::query()->visible()
                ->selectRaw('AVG(rating)')
                ->whereColumn('reviews.course_id', 'courses.id');
            $query->whereRaw(
                '('.$average->toSql().') >= CAST(? AS DECIMAL(10, 4))',
                [...$average->getBindings(), $filters['min_rating']]
            );
        }

        match ($filters['sort'] ?? 'newest') {
            'price_asc' => $query->orderBy('price'),
            'price_desc' => $query->orderByDesc('price'),
            'rating_desc' => $query->orderByDesc('rating'),
            default => $query->latest(),
        };

        return $query->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 9)
            ->appends($filters);
    }

    public function filterOptions(): array
    {
        return [
            'categories' => Category::query()
                ->whereHas('courses', $this->publicCourses(...))
                ->orderBy('name')->get(['id', 'name']),
            'instructors' => User::query()->active()->approvedInstructors()
                ->whereHas('courses', fn (Builder $courses) => $courses->published())
                ->orderBy('name')->orderBy('id')->get(['id', 'name']),
        ];
    }
}
