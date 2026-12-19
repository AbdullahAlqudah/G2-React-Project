<?php

namespace App\Http\Resources\Student;

use App\Enums\EnrollmentStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EnrolledCourseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $total = (int) $this->lessons_total;
        $completed = (int) $this->lessons_completed;
        $last = $this->lastLesson?->section?->course_id === $this->course_id ? $this->lastLesson : null;
        $status = $this->status === EnrollmentStatus::Completed ? 'completed'
            : ($this->lessons_started > 0 || $last ? 'in_progress' : 'not_started');

        return [
            'id' => $this->id,
            'course_id' => $this->course_id,
            'title' => $this->course?->title,
            'description' => $this->course?->description,
            'level' => $this->course?->level?->value,
            'thumbnail_url' => $this->course?->thumbnail ? route('instructor-content.thumbnail', $this->course_id) : null,
            'instructor_name' => $this->course?->instructor?->name,
            'category_name' => $this->course?->category?->name,
            'status' => $status,
            'lessons_total' => $total,
            'lessons_completed' => $completed,
            'progress_percentage' => $total > 0 ? min(100, (int) floor($completed / $total * 100)) : 0,
            'last_lesson_id' => $last?->id,
            'last_lesson_title' => $last?->title,
            'completed_at' => $this->completed_at?->toISOString(),
        ];
    }
}
