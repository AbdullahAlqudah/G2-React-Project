<?php

namespace App\Policies;

use App\Enums\InstructorStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Course;
use App\Models\User;

class CoursePolicy
{
    public function create(User $user): bool
    {
        return $user->role === UserRole::Instructor
            && $user->status === UserStatus::Active
            && $user->instructor_status === InstructorStatus::Approved
            && $user->hasVerifiedEmail();
    }

    public function manage(User $user, Course $course): bool
    {
        return $this->create($user) && $course->instructor_id === $user->id;
    }
}
