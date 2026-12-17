<?php

namespace App\Http\Requests\Student;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCareerGoalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Student;
    }

    public function rules(): array
    {
        return [
            'career_path_id' => [
                'required',
                'integer',
                'exists:career_paths,id',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'career_path_id.required' => 'Please select a career path.',
            'career_path_id.integer' => 'Invalid career path ID.',
            'career_path_id.exists' => 'Career path does not exist.',
        ];
    }
}
