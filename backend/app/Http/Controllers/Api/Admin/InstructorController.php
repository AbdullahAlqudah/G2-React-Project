<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Enums\InstructorStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RejectInstructorRequest;
use App\Http\Resources\Auth\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;


class InstructorController extends Controller
{
    // Retrieve instructors with search and status filters.
    public function index(Request $request)
    {
        Gate::authorize('viewAny', User::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],

            'status' => [
                'nullable',
                Rule::enum(InstructorStatus::class),
            ],

            'per_page' => [
                'nullable',
                'integer',
                'min:1',
                'max:100',
            ],
        ]);

        $query = User::query()
            ->where('role', UserRole::Instructor->value);

        // Filter instructors by approval status.
        if (!empty($filters['status'])) {
            $query->where(
                'instructor_status',
                $filters['status']
            );
        }

        // Search by instructor name or email.
        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return UserResource::collection(
            $query->latest('id')
                ->paginate($filters['per_page'] ?? 15)
                ->withQueryString()
        );
    }

    // Retrieve instructor details.
    public function show(User $user)
    {
        Gate::authorize('view', $user);

        $this->ensureInstructor($user);

        return new UserResource($user);
    }

    // Approve a pending instructor.
    public function approve(User $user)
    {
        return $this->changeStatus(
            $user,
            InstructorStatus::Pending,
            InstructorStatus::Approved
        );
    }

    // Reject a pending instructor with a reason.
    public function reject(
        RejectInstructorRequest $request,
        User $user
    ) {
        return $this->changeStatus(
            $user,
            InstructorStatus::Pending,
            InstructorStatus::Rejected,
            $request->validated('rejection_reason')
        );
    }

    // Suspend an approved instructor.
    public function suspend(User $user)
    {
        return $this->changeStatus(
            $user,
            InstructorStatus::Approved,
            InstructorStatus::Suspended
        );
    }

    // Reactivate a suspended instructor.
    public function reactivate(User $user)
    {
        return $this->changeStatus(
            $user,
            InstructorStatus::Suspended,
            InstructorStatus::Approved
        );
    }

    // Ensure the target user is an instructor.
    private function ensureInstructor(User $user): void
    {
        abort_unless(
            $user->role === UserRole::Instructor,
            404,
            'Instructor not found.'
        );
    }

    // Apply a valid instructor status transition.
    private function changeStatus(
        User $user,
        InstructorStatus $expectedStatus,
        InstructorStatus $newStatus,
        ?string $reason = null
    ) {
        Gate::authorize('update', $user);

        $instructor = DB::transaction(
            function () use (
                $user,
                $expectedStatus,
                $newStatus,
                $reason
            ) {
                // Lock the instructor during the status update.
                $instructor = User::query()
                    ->lockForUpdate()
                    ->findOrFail($user->id);

                $this->ensureInstructor($instructor);

                // Prevent invalid status transitions.
                abort_unless(
                    $instructor->instructor_status === $expectedStatus,
                    409,
                    'Invalid instructor status transition.'
                );

                // Prevent approval of blocked accounts.
                if ($newStatus === InstructorStatus::Approved) {
                    abort_unless(
                        $instructor->status === UserStatus::Active,
                        409,
                        'The instructor account is blocked.'
                    );
                }

                // Update the instructor approval status.
                $instructor->update([
                    'instructor_status' => $newStatus,
                    'rejection_reason' => $reason,
                ]);

                return $instructor->refresh();
            }
        );

        return new UserResource($instructor);
    }
}