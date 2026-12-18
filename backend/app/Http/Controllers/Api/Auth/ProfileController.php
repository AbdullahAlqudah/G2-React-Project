<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Requests\Auth\UpdatePasswordRequest;
use App\Http\Requests\Auth\UploadAvatarRequest;
use App\Http\Requests\Auth\UploadCvRequest;
use App\Http\Resources\Auth\UserResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ProfileController extends Controller
{
    // Retrieve the authenticated user's profile.
    public function show(Request $request)
    {
        return new UserResource($request->user());
    }

    // Update editable profile information.
    public function update(UpdateProfileRequest $request)
    {
        $user = $request->user();

        $user->update($request->validated());

        return new UserResource($user->refresh());
    }

    // Change the authenticated user's password.
    public function updatePassword(UpdatePasswordRequest $request)
    {
        $user = $request->user();

        DB::transaction(function () use ($user, $request) {

            $user->forceFill([
                'password' => Hash::make(
                    $request->validated('password')
                ),
                'remember_token' => Str::random(60),
            ])->save();

            // Revoke other database sessions.
            DB::table('sessions')
                ->where('user_id', $user->id)
                ->where('id', '!=', $request->session()->getId())
                ->delete();

            // Revoke existing personal access tokens.
            $user->tokens()->delete();
        });

        // Regenerate the current session.
        $request->session()->regenerate();

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }

    // Upload or replace the user's profile image.
    public function uploadAvatar(UploadAvatarRequest $request)
    {
        $user = $request->user();

        $path = $request->file('avatar')->store(
            'avatars/' . $user->id,
            'public'
        );

        if (!$path) {
            throw new RuntimeException('Avatar upload failed.');
        }

        try {
            $oldPath = DB::transaction(function () use ($user, $path) {

                $account = $user->newQuery()
                    ->lockForUpdate()
                    ->findOrFail($user->id);

                $oldPath = $account->avatar;

                $account->update([
                    'avatar' => $path,
                ]);

                return $oldPath;
            });
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($path);

            throw $exception;
        }

        if ($oldPath) {
            Storage::disk('public')->delete($oldPath);
        }

        return new UserResource($user->refresh());
    }

    // Remove the user's profile image.
    public function deleteAvatar(Request $request)
    {
        $user = $request->user();

        $oldPath = DB::transaction(function () use ($user) {

            $account = $user->newQuery()
                ->lockForUpdate()
                ->findOrFail($user->id);

            $oldPath = $account->avatar;

            $account->update([
                'avatar' => null,
            ]);

            return $oldPath;
        });

        if ($oldPath) {
            Storage::disk('public')->delete($oldPath);
        }

        return response()->json([
            'message' => 'Avatar deleted successfully.',
        ]);
    }

    // Upload or replace the user's private CV.
    public function uploadCv(UploadCvRequest $request)
    {
        $user = $request->user();

        $path = $request->file('cv')->store(
            'cvs/' . $user->id,
            'local'
        );

        if (!$path) {
            throw new RuntimeException('CV upload failed.');
        }

        try {
            $oldPath = DB::transaction(function () use ($user, $path) {

                $account = $user->newQuery()
                    ->lockForUpdate()
                    ->findOrFail($user->id);

                $oldPath = $account->cv_path;

                $account->update([
                    'cv_path' => $path,
                ]);

                return $oldPath;
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);

            throw $exception;
        }

        if ($oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return response()->json([
            'message' => 'CV uploaded successfully.',
            'has_cv' => true,
        ]);
    }

    // Download the authenticated user's private CV.
    public function downloadCv(Request $request)
    {
        $user = $request->user();

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        abort_unless(
            $user->cv_path &&
                $disk->exists($user->cv_path),
            404,
            'CV not found.'
        );

        return $disk->download($user->cv_path);
    }

    // Remove the user's private CV.
    public function deleteCv(Request $request)
    {
        $user = $request->user();

        $oldPath = DB::transaction(function () use ($user) {

            $account = $user->newQuery()
                ->lockForUpdate()
                ->findOrFail($user->id);

            $oldPath = $account->cv_path;

            $account->update([
                'cv_path' => null,
            ]);

            return $oldPath;
        });

        if ($oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return response()->json([
            'message' => 'CV deleted successfully.',
            'has_cv' => false,
        ]);
    }
}
