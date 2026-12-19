<?php

namespace App\Http\Requests\Instructor;

use Illuminate\Foundation\Http\FormRequest;

class SaveLessonRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'content' => ['nullable', 'string', 'max:100000'],
            'section_id' => ['sometimes', 'integer', 'exists:sections,id'],
            'duration_seconds' => ['required', 'integer', 'min:0', 'max:604800'],
            'is_preview' => ['sometimes', 'boolean'],
        ];
    }
}
