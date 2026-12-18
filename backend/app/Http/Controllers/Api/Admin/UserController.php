<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Enums\InstructorStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreUserRequest;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\Auth\UserResource;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    // Retrieve users with search, filters and pagination.
    public function index(Request $request)
    {
        Gate::authorize('viewAny', User::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', Rule::enum(UserRole::class)],
            'status' => ['nullable', Rule::enum(UserStatus::class)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = User::query();

        // Search by name or email.
        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        // Filter users by role.
        if (!empty($filters['role'])) {
            $query->where('role', $filters['role']);
        }

        // Filter users by account status.
        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        $users = $query
            ->latest('id')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return UserResource::collection($users);
    }

    // Create a new user.
    public function store(StoreUserRequest $request)
    {
        Gate::authorize('create', User::class);

        $data = $request->validated();

        $role = UserRole::from($data['role']);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'phone' => $data['phone'] ?? null,
            'bio' => $data['bio'] ?? null,
            'role' => $role,
            'status' => UserStatus::Active,

            'instructor_status' =>
                $role === UserRole::Instructor
                    ? InstructorStatus::Pending
                    : null,
        ]);

        event(new Registered($user));

        return (new UserResource($user))
            ->response()
            ->setStatusCode(201);
    }

    // Retrieve a specific user.
    public function show(User $user)
    {
        Gate::authorize('view', $user);

        return new UserResource($user);
    }

    // Update user information.
    public function update(
        UpdateUserRequest $request,
        User $user
    ) {
        Gate::authorize('update', $user);

        $user->update($request->validated());

        return new UserResource($user->refresh());
    }

    // Soft delete a user.
    public function destroy(User $user)
    {
        Gate::authorize('delete', $user);

        DB::transaction(function () use ($user) {
            $this->revokeAccess($user);

            $user->delete();
        });

        return response()->json([
            'message' => 'User deleted successfully.',
        ]);
    }

    // Block a user and revoke existing access.
    public function block(User $user)
    {
        Gate::authorize('block', $user);

        DB::transaction(function () use ($user) {
            $user->update([
                'status' => UserStatus::Blocked,
            ]);

            $this->revokeAccess($user);
        });

        return new UserResource($user->refresh());
    }

    // Restore access to a blocked account.
    public function unblock(User $user)
    {
        Gate::authorize('unblock', $user);

        $user->update([
            'status' => UserStatus::Active,
        ]);

        return new UserResource($user->refresh());
    }

    // Revoke sessions, tokens and remember-me access.
    private function revokeAccess(User $user): void
    {
        DB::table('sessions')
            ->where('user_id', $user->id)
            ->delete();

        $user->tokens()->delete();

        $user->forceFill([
            'remember_token' => Str::random(60),
        ])->save();
    }
}