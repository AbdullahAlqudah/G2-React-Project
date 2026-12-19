<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->role === UserRole::Student && $user->status === UserStatus::Active && $user->email_verified_at !== null;
    }

    public function view(User $user, Order $order): bool
    {
        return $this->viewAny($user) && $user->id === $order->user_id;
    }
}
