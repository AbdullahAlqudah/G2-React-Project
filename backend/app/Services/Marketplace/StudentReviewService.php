<?php

namespace App\Services\Marketplace;

use App\Enums\EnrollmentStatus;
use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class StudentReviewService
{
    public function __construct(private CourseCatalogService $catalog) {}

    private function target(string $type, string $id): void
    {
        abort_unless(in_array($type, ['course', 'instructor'], true) && preg_match('/^[1-9][0-9]{0,17}$/', $id), 404);
        if ($type === 'course') {
            $this->catalog->publicCourses(Course::query())->findOrFail($id);
        } else {
            User::query()->active()->approvedInstructors()->findOrFail($id);
        }
    }

    private function query(User $student, string $type, string $id): Builder
    {
        return Review::query()->where('user_id', $student->id)
            ->where($type === 'course' ? 'course_id' : 'instructor_id', $id)
            ->whereNull($type === 'course' ? 'instructor_id' : 'course_id');
    }

    private function eligible(User $student, string $type, string $id): bool
    {
        return $student->enrollments()->whereIn('status', [EnrollmentStatus::Active, EnrollmentStatus::Completed])
            ->whereHas('course', fn (Builder $courses) => $this->catalog->publicCourses($courses)
                ->where($type === 'course' ? 'id' : 'instructor_id', $id))->exists();
    }

    public function status(User $student, string $type, string $id): array
    {
        $this->target($type, $id);

        return ['eligible' => $this->eligible($student, $type, $id), 'review' => $this->query($student, $type, $id)->first()];
    }

    public function mutate(User $student, string $type, string $id, string $action, array $fields = []): ?Review
    {
        return DB::transaction(function () use ($student, $type, $id, $action, $fields) {
            // Shared lock prevents simultaneous duplicate submissions by the same student.
            $student = User::query()->lockForUpdate()->findOrFail($student->id);
            abort_unless($student->can('create', Review::class), 403);
            $this->target($type, $id);
            $review = $this->query($student, $type, $id)->lockForUpdate()->first();

            if ($action === 'create') {
                abort_unless($this->eligible($student, $type, $id), 403, 'Enrollment is required.');
                abort_if($review, 409, 'A review already exists.');

                return Review::create([
                    'user_id' => $student->id,
                    'course_id' => $type === 'course' ? $id : null,
                    'instructor_id' => $type === 'instructor' ? $id : null,
                    'rating' => $fields['rating'],
                    'comment' => $fields['comment'] ?? null,
                    'is_hidden' => false,
                ]);
            }

            abort_unless($review, 404);
            Gate::forUser($student)->authorize($action, $review);
            // Do not allow deletion/reposting to circumvent Admin moderation.
            abort_if($review->is_hidden, 409, 'This review is under moderation.');
            if ($action === 'delete') {
                $review->delete();

                return null;
            }
            abort_unless($this->eligible($student, $type, $id), 403, 'Enrollment is required.');
            $review->update(['rating' => $fields['rating'], 'comment' => $fields['comment'] ?? null]);

            return $review;
        });
    }
}
