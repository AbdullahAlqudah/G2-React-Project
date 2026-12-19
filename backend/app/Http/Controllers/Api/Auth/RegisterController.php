<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\InstructorStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class RegisterController extends Controller
{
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

        app(EmailOtpController::class)->issue($user);

        return response()->json([
            'message' => 'Account created. Check your email for the verification code.',
            'email' => $user->email,
            'requires_verification' => true,
        ], 201);
    }
}
