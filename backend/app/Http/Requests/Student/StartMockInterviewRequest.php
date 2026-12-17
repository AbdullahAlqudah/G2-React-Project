<?php

namespace App\Http\Requests\Student;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class StartMockInterviewRequest extends FormRequest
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
            'level' => [
                'required',
                'in:junior,mid,senior',
            ],
            'interview_type' => [
                'required',
                'in:technical,hr,mixed',
            ],
            'questions_count' => [
                'required',
                'integer',
                'in:5,10,15',
            ],
            'consent' => [
                'required',
                'accepted',
            ],
        ];
    }
}
