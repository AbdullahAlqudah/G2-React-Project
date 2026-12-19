<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\User;

class AiSessionPolicy
{
    // Marketplace AI actions only; admin insights retain their existing authorization.
    public function useMarketplace(User $user): bool
    {
        return $user->role === UserRole::Student && $user->status === UserStatus::Active && $user->hasVerifiedEmail();
    }
}
