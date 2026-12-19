<?php

namespace App\Services\Learning;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentStatus;
use App\Enums\InstructorStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Gate;

class InstructorContentAccess
{
    public function catalog(): Builder
    {
        // DEV 2 uses this query for Marketplace and recommendations so both respect DEV 1 moderation.
        return Course::query()->published()->whereHas('instructor', $this->approvedInstructor(...));
    }

    public function approvedInstructor(Builder $query): void
    {
        $query->where('role', UserRole::Instructor)
            ->where('status', UserStatus::Active)
            ->where('instructor_status', InstructorStatus::Approved);
    }

    public function enrolled(?User $user, Course $course): bool
    {
        return $this->eligibleEnrollment($user, $course) !== null;
    }

    public function eligibleEnrollment(?User $user, Course $course): ?Enrollment
    {
        if (! $user
    || $user->role !== UserRole::Student
    || $user->status !== UserStatus::Active
    || ! $user->hasVerifiedEmail()) {
            return null;
        }

        if (
            in_array($course->status, [
                CourseStatus::Suspended,
                CourseStatus::PendingApproval,
            ], true)
            && $course->block_existing_students
        ) {
            return null;
        }

        // DEV 2 sets paid_at after the verified Stripe webhook. An enrollment without an order item is free.
        // DEV 5 can use this enrollment ID when writing lesson progress for the same student and course.
        return $course->enrollments()->where('user_id', $user->id)
            ->whereIn('status', [EnrollmentStatus::Active, EnrollmentStatus::Completed])
            ->where(fn ($query) => $query->whereNull('order_item_id')->orWhereHas('orderItem', fn ($item) => $item
                ->where('course_id', $course->id)
                ->whereHas('order', fn ($order) => $order->where('user_id', $user->id)
                    ->where('status', OrderStatus::Paid)->whereNotNull('paid_at'))))
            ->first();
    }

    public function canPreview(?User $user, Course $course): bool
    {
        return ($user && Gate::forUser($user)->allows('manage', $course))
            || $this->catalog()->whereKey($course->id)->exists();
    }
}
