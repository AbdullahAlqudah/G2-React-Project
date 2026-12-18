<?php

namespace App\Services\Marketplace;

use App\Enums\EnrollmentStatus;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class InstructorProfileService
{
    public function __construct(private CourseCatalogService $catalog) {}

    public function show(string $instructorId, int $page): array
    {
        $visibleReviews = fn (Builder $reviews) => $reviews->visible()->whereNull('course_id');

        $instructor = User::query()->active()->approvedInstructors()
            ->select(['id', 'name', 'bio', 'avatar'])
            ->withCount(['instructorReviews as reviews_count' => $visibleReviews])
            ->withAvg(['instructorReviews as rating' => $visibleReviews], 'rating')
            ->findOrFail($instructorId);

        $courses = $this->catalog->cardQuery()->where('instructor_id', $instructor->id)
            ->latest()->orderByDesc('id')->paginate(9, page: $page);

        $studentsCount = Enrollment::query()
            ->whereIn('status', [EnrollmentStatus::Active, EnrollmentStatus::Completed])
            ->whereHas('course', fn (Builder $courses) => $this->catalog->publicCourses($courses)->where('instructor_id', $instructor->id))
            ->whereHas('user', fn (Builder $users) => $users->active()->where('role', 'student'))
            ->distinct()->count('user_id');

        $reviews = $instructor->instructorReviews()->visible()->whereNull('course_id')
            ->latest()->orderByDesc('id')->limit(10)
            ->get(['id', 'rating', 'comment', 'created_at']);

        return compact('instructor', 'courses', 'studentsCount', 'reviews');
    }
}
