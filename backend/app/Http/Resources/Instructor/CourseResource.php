<?php

namespace App\Http\Resources\Instructor;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CourseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'instructor_id' => $this->instructor_id,
            'category_id' => $this->category_id,
            'title' => $this->title,
            'description' => $this->description,
            'thumbnail_url' => $this->thumbnail ? route('instructor-content.thumbnail', $this->id) : null,
            'price' => $this->price,
            'is_free' => (float) $this->price === 0.0,
            'level' => $this->level,
            'status' => $this->status,
            'suspension_reason' => $this->suspension_reason,
'block_existing_students' => $this->block_existing_students,
'suspended_at' => $this->suspended_at,
'approval_requested_at' => $this->approval_requested_at,
'approval_rejection_reason' => $this->approval_rejection_reason,
            'updated_at' => $this->updated_at,
            'category' => $this->whenLoaded('category'),
            'skills' => $this->whenLoaded('skills', fn () => $this->skills->map->only(['id', 'name'])),
            'instructor' => $this->whenLoaded('instructor'),
            'sections_count' => $this->whenCounted('sections'),
            'enrollments_count' => $this->whenCounted('enrollments'),
        ];
    }
}
