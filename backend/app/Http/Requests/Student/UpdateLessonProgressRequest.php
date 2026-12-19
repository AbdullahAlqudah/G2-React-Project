<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLessonProgressRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Protected student route; service validates enrollment ownership.
    }

    public function rules(): array
    {
        return [
            'action' => ['required', Rule::in(['visit', 'watch', 'complete'])],
            'watched_seconds' => ['required_if:action,watch', 'integer', 'min:0', 'max:4294967295'],
            'user_id' => ['prohibited'],
            'enrollment_id' => ['prohibited'],
            'completed_at' => ['prohibited'],
        ];
    }
}
