<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Roadmap;
use App\Models\User;

class RoadmapPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->role === UserRole::Student && $user->status === UserStatus::Active && $user->hasVerifiedEmail();
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function view(User $user, Roadmap $roadmap): bool
    {
        return $this->viewAny($user) && $roadmap->user_id === $user->id;
    }
}
