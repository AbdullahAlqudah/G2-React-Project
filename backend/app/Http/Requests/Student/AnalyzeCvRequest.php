<?php

namespace App\Http\Requests\Student;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class AnalyzeCvRequest extends FormRequest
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
            'consent' => ['required', 'accepted'],
        ];
    }
}
