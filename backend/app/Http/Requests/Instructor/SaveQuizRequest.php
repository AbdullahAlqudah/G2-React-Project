<?php

namespace App\Http\Requests\Instructor;

use App\Enums\QuizType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveQuizRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'instructions' => ['nullable', 'string', 'max:20000'],
            'type' => ['required', Rule::enum(QuizType::class)],
            'course_id' => ['required_if:type,course', 'prohibited_if:type,placement', 'nullable', 'integer', 'exists:courses,id'],
            'lesson_id' => ['prohibited_if:type,placement', 'nullable', 'integer', 'exists:lessons,id'],
            'career_path_id' => ['required_if:type,placement', 'prohibited_if:type,course', 'nullable', 'integer', 'exists:career_paths,id'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'passing_grade' => ['required', 'numeric', 'decimal:0,2', 'between:0,100'],
        ];
    }
}
