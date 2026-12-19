<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StudyMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Route middleware and course/lesson entitlement in service.
    }

    public function rules(): array
    {
        return [
            'request_id' => ['required', 'uuid'],
            'action' => ['required', Rule::in(['ask', 'explain', 'simplify', 'examples', 'summarize'])],
            'message' => ['required_if:action,ask', 'nullable', 'string', 'max:2000'],
            'user_id' => ['prohibited'], 'course_id' => ['prohibited'], 'lesson_id' => ['prohibited'],
            'context' => ['prohibited'], 'history' => ['prohibited'], 'prompt' => ['prohibited'],
        ];
    }
}
