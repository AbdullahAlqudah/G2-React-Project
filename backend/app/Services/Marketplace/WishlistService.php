<?php

namespace App\Services\Marketplace;

use App\Enums\SavedCourseType;
use App\Models\SavedCourse;
use App\Models\User;
use Illuminate\Support\Collection;

class WishlistService
{
    public function __construct(private CourseCatalogService $catalog) {}

    public function index(User $user): Collection
    {
        $saved = $user->savedCourses()->wishlist()
            ->latest()
            ->orderByDesc('id')
            ->get(['id', 'course_id']);

        $courses = $this->catalog->cardQuery()
            ->whereIn('id', $saved->pluck('course_id'))
            ->get()
            ->keyBy('id');

        return $saved->map(function (SavedCourse $item) use ($courses) {
            $course = $courses->get($item->course_id);

            return [
                'course_id' => $item->course_id,
                'course' => $course,
                'status' => $course ? 'available' : 'unavailable',
            ];
        });
    }

    public function add(User $user, int $courseId): array
    {
        $course = $this->catalog->cardQuery()->findOrFail($courseId);

        $saved = $user->savedCourses()->firstOrCreate([
            'course_id' => $course->id,
            'type' => SavedCourseType::Wishlist->value,
        ]);

        return [
            'created' => $saved->wasRecentlyCreated,
            'item' => ['course_id' => $course->id, 'course' => $course],
        ];
    }

    public function remove(User $user, string $courseId): void
    {
        $user->savedCourses()->wishlist()->where('course_id', $courseId)->delete();
    }
}
