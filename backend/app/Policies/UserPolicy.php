<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\User;

class UserPolicy
{
    // Check whether the current user is an active admin.
    private function isAdmin(User $user): bool
    {
        return $user->role === UserRole::Admin
            && $user->status === UserStatus::Active
            && $user->hasVerifiedEmail();
    }

    public function viewAny(User $user): bool
    {
        return $this->isAdmin($user);
    }

    public function view(User $user, User $target): bool
    {
        return $this->isAdmin($user);
    }

    public function create(User $user): bool
    {
        return $this->isAdmin($user);
    }

    public function update(User $user, User $target): bool
    {
        return $this->isAdmin($user)
            && $target->role !== UserRole::Admin;
    }

    public function delete(User $user, User $target): bool
    {
        return $this->isAdmin($user)
            && $target->role !== UserRole::Admin
            && $user->id !== $target->id;
    }

    public function block(User $user, User $target): bool
    {
        return $this->isAdmin($user)
            && $target->role !== UserRole::Admin
            && $user->id !== $target->id;
    }

    public function unblock(User $user, User $target): bool
    {
        return $this->block($user, $target);
    }
}