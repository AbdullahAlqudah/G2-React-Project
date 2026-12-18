<?php

namespace App\Http\Resources\Auth;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;
use Illuminate\Filesystem\FilesystemAdapter;

class UserResource extends JsonResource
{
    // Transform the user into a safe API response.
    public function toArray(Request $request): array
    {
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('public');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'bio' => $this->bio,

            'avatar' => $this->avatar,

            'avatar_url' => $this->avatar
                ? $disk->url($this->avatar)
                : null,

            'has_cv' => $this->cv_path !== null,

            'role' => $this->role->value,
            'status' => $this->status->value,

            'instructor_status' =>
            $this->instructor_status?->value,

            'rejection_reason' => $this->when(
                $request->user()?->id === $this->id ||
                    $request->user()?->role === \App\Enums\UserRole::Admin,
                $this->rejection_reason
            ),

            'email_verified' =>
            $this->email_verified_at !== null,

            'career_path_id' => $this->career_path_id,

            'created_at' =>
            $this->created_at?->toISOString(),
        ];
    }
}
