<?php

namespace App\Http\Resources\Instructor;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class QuizResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            ...$this->resource->only(['id', 'title', 'type', 'course_id', 'lesson_id', 'career_path_id', 'instructions',
                'duration_minutes', 'passing_grade', 'is_published']),
            'total_marks' => $this->questions_sum_marks ?? $this->whenLoaded('questions', fn () => round($this->questions->sum('marks'), 2)),
            'questions_count' => $this->whenCounted('questions'),
            'questions' => $this->whenLoaded('questions', fn () => $this->questions->map->only([
                'id', 'question', 'type', 'options', 'correct_answer', 'grading_criteria',
                'explanation', 'marks', 'difficulty', 'skill_id', 'is_ai_generated',
            ])),
        ];
    }
}
