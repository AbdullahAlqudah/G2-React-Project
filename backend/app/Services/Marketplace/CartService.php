<?php

namespace App\Services\Marketplace;

use App\Enums\EnrollmentStatus;
use App\Enums\SavedCourseType;
use App\Models\Course;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CartService
{
    public function __construct(private CourseCatalogService $catalog) {}

    public function index(User $user): array
    {
        $saved = $user->savedCourses()->cart()->latest()->orderByDesc('id')->get(['id', 'course_id']);
        $courseIds = $saved->pluck('course_id');
        $courses = $this->catalog->cardQuery()->whereIn('id', $courseIds)->get()->keyBy('id');
        $enrolled = $user->enrollments()->whereIn('course_id', $courseIds)
            ->whereIn('status', [EnrollmentStatus::Active, EnrollmentStatus::Completed])
            ->pluck('course_id')->flip();

        $total = 0;
        $items = $saved->map(function ($item) use ($courses, $enrolled, &$total) {
            $course = $courses->get($item->course_id);
            $status = match (true) {
                $course === null => 'unavailable',
                $enrolled->has($item->course_id) => 'enrolled',
                $this->cents($course->price) <= 0 => 'free',
                default => 'available',
            };
            if ($status === 'available') {
                $total += $this->cents($course->price);
            }

            return ['course_id' => $item->course_id, 'course' => $course, 'status' => $status];
        });

        return [
            'items' => $items,
            'total' => $this->decimal($total),
            'currency' => 'USD',
            'ready_for_checkout' => $items->isNotEmpty() && $items->every(fn ($item) => $item['status'] === 'available'),
        ];
    }

    public function add(User $user, int $courseId): bool
    {
        $course = $this->catalog->cardQuery()->findOrFail($courseId);
        $this->ensureEligible($user, $course);

        return $user->savedCourses()->firstOrCreate([
            'course_id' => $course->id,
            'type' => SavedCourseType::Cart->value,
        ])->wasRecentlyCreated;
    }

    public function moveFromWishlist(User $user, int $courseId): bool
    {
        return DB::transaction(function () use ($user, $courseId) {
            $saved = $user->savedCourses()->wishlist()->where('course_id', $courseId)->lockForUpdate()->firstOrFail();
            $created = $this->add($user, $courseId);
            $saved->delete();

            return $created;
        });
    }

    public function remove(User $user, string $courseId): void
    {
        $user->savedCourses()->cart()->where('course_id', $courseId)->delete();
    }

    public function clear(User $user): void
    {
        // Only saved cart rows, never orders, enrollments, or wishlist entries.
        $user->savedCourses()->cart()->delete();
    }

    private function ensureEligible(User $user, Course $course): void
    {
        abort_if($this->cents($course->price) <= 0, 409, 'Free courses use free enrollment, not the cart.');
        abort_if($user->enrollments()->where('course_id', $course->id)
            ->whereIn('status', [EnrollmentStatus::Active, EnrollmentStatus::Completed])->exists(),
            409, 'You already have an enrollment for this course.');
    }

    private function cents(string $decimal): int
    {
        [$whole, $fraction] = explode('.', $decimal);

        return ((int) $whole * 100) + (int) $fraction;
    }

    private function decimal(int $cents): string
    {
        return intdiv($cents, 100).'.'.str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }
}
