<?php

namespace App\Services\Student;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class StudentCoursePlayer
{
    public function __construct(private readonly InstructorContentAccess $access) {}

    public function progress(User $student, Course $course): array
    {
        $enrollment = $this->access->eligibleEnrollment($student, $course);
        abort_unless($enrollment, 403);

        return $this->summary($enrollment, $course);
    }

    public function update(User $student, Course $course, Lesson $lesson, array $data): array
    {
        return DB::transaction(function () use ($student, $course, $lesson, $data): array {
            // Use the same course-first lock order as DEV 3. Serialize writes for
            // one enrollment, including concurrent visits and unique progress rows.
            $currentCourse = Course::query()->lockForUpdate()->findOrFail($course->id);
            $enrollment = Enrollment::query()->where('course_id', $currentCourse->id)
                ->where('user_id', $student->id)->lockForUpdate()->first();
            abort_unless($enrollment, 403);

            // Keep the existing payment contract; lock linked records before
            // checking eligibility so a concurrent refund cannot race the write.
            if ($enrollment->order_item_id !== null) {
                $item = OrderItem::query()->lockForUpdate()->find($enrollment->order_item_id);
                abort_unless($item, 403);
                abort_unless(Order::query()->lockForUpdate()->find($item->order_id), 403);
            }

            $eligible = $this->access->eligibleEnrollment($student, $currentCourse);
            abort_unless($eligible && $eligible->is($enrollment), 403);

            $currentLesson = Lesson::query()->whereHas('section', fn (Builder $section) =>
                $section->where('course_id', $currentCourse->id))
                ->lockForUpdate()->findOrFail($lesson->id);

            $row = LessonProgress::query()->firstOrNew([
                'enrollment_id' => $enrollment->id,
                'lesson_id' => $currentLesson->id,
            ]);
            if (! $row->exists) {
                $row->watched_seconds = 0;
            }

            if (isset($data['watched_seconds']) && $currentLesson->video_path) {
                // Client-reported playback is informational, not proof of learning.
                // Absolute cumulative seconds, monotonic and capped by authored duration.
                $reported = min((int) $data['watched_seconds'], max(0, $currentLesson->duration_seconds));
                $row->watched_seconds = max((int) $row->watched_seconds, $reported);
            }

            if ($data['action'] === 'complete' && $row->completed_at === null) {
                $row->completed_at = now();
            }
            $row->save();

            if ($data['action'] === 'visit') {
                $enrollment->last_lesson_id = $currentLesson->id;
                $enrollment->updated_at = now();
                $enrollment->save();
            } elseif ($data['action'] === 'complete') {
                // A background video heartbeat must never move the resume pointer.
                $enrollment->touch();
            }

            // Course-level completion and certificate eligibility are handled
            // later with required quizzes and the team's agreed completion rules.
            return $this->summary($enrollment, $currentCourse);
        }, 3);
    }

    private function summary(Enrollment $enrollment, Course $course): array
    {
        $lessons = Lesson::query()->whereHas('section', fn (Builder $section) =>
            $section->where('course_id', $course->id));
        $total = (clone $lessons)->count();

        $rows = $enrollment->lessonProgress()
            ->whereIn('lesson_id', (clone $lessons)->select('id'))
            ->orderBy('lesson_id')->get(['lesson_id', 'watched_seconds', 'completed_at']);
        $completed = $rows->whereNotNull('completed_at')->count();
        $resumeId = $enrollment->last_lesson_id;
        if ($resumeId !== null && ! (clone $lessons)->whereKey($resumeId)->exists()) {
            $resumeId = null;
        }

        return [
            'course_id' => $course->id,
            'enrollment_id' => $enrollment->id,
            'enrollment_status' => $enrollment->status->value,
            'last_lesson_id' => $resumeId,
            'lessons_total' => $total,
            'lessons_completed' => $completed,
            'progress_percentage' => $total > 0 ? min(100, (int) floor($completed / $total * 100)) : 0,
            'lessons' => $rows->map(fn (LessonProgress $row) => [
                'lesson_id' => $row->lesson_id,
                'watched_seconds' => (int) $row->watched_seconds,
                'completed_at' => $row->completed_at?->toISOString(),
            ])->values(),
        ];
    }
}
