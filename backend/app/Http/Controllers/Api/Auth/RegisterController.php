<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Enums\InstructorStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\Auth\UserResource;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\JsonResponse;

class RegisterController extends Controller
{
    // Register a new student or instructor.
    public function store(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $role = UserRole::from($data['role']);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $role,
            'status' => UserStatus::Active,

            'instructor_status' => $role === UserRole::Instructor
                ? InstructorStatus::Pending
                : null,
        ]);

        // Trigger the email verification notification.
        event(new Registered($user));

        return (new UserResource($user))
            ->response()
            ->setStatusCode(201);
    }
}