<?php

namespace App\Services\Instructor;

use App\Enums\CourseStatus;
use App\Events\CoursePublished;
use App\Events\CourseUnpublished;
use App\Models\Course;
use App\Models\User;
use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class CourseService
{
    public function requestApproval(Course $course): Course
{
    return $this->edit($course, function (Course $locked): Course {
        abort_unless(
            $locked->status === CourseStatus::Suspended,
            409,
            'Only suspended courses can request re-approval.'
        );

        if (! $locked->sections()->whereHas('lessons')->exists()) {
            throw ValidationException::withMessages([
                'sections' => 'Add a lesson before requesting approval.',
            ]);
        }

        $locked->forceFill([
            'status' => CourseStatus::PendingApproval,
            'approval_requested_at' => now(),
            'approval_rejection_reason' => null,
        ])->save();

        return $locked->refresh();
    });
}
    public function save(User $instructor, array $data, ?Course $course = null): Course
    {
        $persist = function (Course $target) use ($data): Course {
            $target->fill(Arr::except($data, ['skill_ids', 'is_free', 'thumbnail']))->save();
            if (array_key_exists('skill_ids', $data)) {
                $target->skills()->sync($data['skill_ids']);
            }

            return $target;
        };

        $operation = fn () => $course
            ? $this->edit($course, $persist)
            : DB::transaction(fn () => $persist(new Course([
                'instructor_id' => $instructor->id,
                'status' => CourseStatus::Draft,
            ])));

        return $this->withThumbnail($data['thumbnail'] ?? null, $operation);
    }

    public function edit(Course $course, Closure $action): mixed
{
    return DB::transaction(function () use ($course, $action) {
        $locked = Course::query()
            ->lockForUpdate()
            ->findOrFail($course->id);

        abort_if(
            $locked->status === CourseStatus::PendingApproval,
            409,
            'This course is awaiting admin approval.'
        );

        return $action($locked);
    });
}

    public function transition(Course $course, CourseStatus $status): Course
{
    return $this->edit($course, function (Course $locked) use ($status): Course {
        abort_if(
            $locked->status === CourseStatus::Suspended,
            409,
            'This course requires admin approval before publishing.'
        );

        abort_unless(
            in_array($status, [
                CourseStatus::Draft,
                CourseStatus::Published,
            ], true),
            409,
            'Invalid course status.'
        );

        if ($locked->status === $status) {
            return $locked;
        }

        if ($status === CourseStatus::Published &&
            ! $locked->sections()->whereHas('lessons')->exists()) {
            throw ValidationException::withMessages([
                'sections' => 'Add a lesson before publishing the course.',
            ]);
        }

        $locked->update(['status' => $status]);

        event($status === CourseStatus::Published
            ? new CoursePublished($locked->id)
            : new CourseUnpublished($locked->id));

        return $locked;
    });
}

    public function thumbnail(Course $course, UploadedFile $file): Course
    {
        return $this->withThumbnail($file, fn () => $course);
    }

    private function withThumbnail(?UploadedFile $file, Closure $operation): Course
    {
        if (! $file) {
            return $operation();
        }

        $path = $file->store('instructor/thumbnails', 'local');
        abort_unless($path, 503, 'Thumbnail storage is unavailable.');

        try {
            [$course, $oldPath] = DB::transaction(function () use ($path, $operation): array {
                $course = $operation();

                return $this->edit($course, function (Course $locked) use ($path): array {
                    $oldPath = $locked->thumbnail;
                    $locked->update(['thumbnail' => $path]);

                    return [$locked, $oldPath];
                });
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }

        if ($oldPath && str_starts_with($oldPath, 'instructor/thumbnails/')) {
            Storage::disk('local')->delete($oldPath);
        }

        return $course;
    }
}
