<?php

namespace App\Services\Marketplace;

use App\Enums\EnrollmentStatus;
use App\Enums\OrderStatus;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class FreeEnrollmentService
{
    public function __construct(private CourseCatalogService $catalog) {}

    public function status(User $user, string $courseId): ?Enrollment
    {
        $this->catalog->publicCourses(Course::query())->findOrFail($courseId);

        return $user->enrollments()->where('course_id', $courseId)->first();
    }

    public function enroll(User $user, string $courseId): array
    {
        // Use the same per-user lock as paid checkout and fulfillment.
        return DB::transaction(function () use ($user, $courseId) {
            $student = User::query()->lockForUpdate()->findOrFail($user->id);
            abort_unless($student->can('create', Enrollment::class), 403);
            $course = $this->catalog->publicCourses(Course::query())->lockForUpdate()->findOrFail($courseId);
            $existing = $student->enrollments()->where('course_id', $course->id)->first();
            if ($existing) {
                abort_if($existing->status === EnrollmentStatus::Revoked, 409, 'Enrollment has been revoked.');

                return ['enrollment' => $existing, 'created' => false];
            }

            abort_unless($course->price === '0.00', 409, 'Paid courses require verified checkout.');
            // A previously paid course can become free while checkout is pending.
            // Do not create competing access; wait for verified payment or expiration.
            abort_if($student->orders()->whereIn('status', [
                OrderStatus::Pending,
                OrderStatus::RefundPending,
            ])
                ->whereHas('items', fn ($items) => $items->where('course_id', $course->id))->exists(),
                409, 'Previous checkout requires confirmation or expiration.');

            $enrollment = $student->enrollments()->create([
                'course_id' => $course->id,
                'order_item_id' => null,
                'status' => EnrollmentStatus::Active,
            ]);
            $student->savedCourses()->cart()->where('course_id', $course->id)->delete();

            return ['enrollment' => $enrollment, 'created' => true];
        });
    }
}
