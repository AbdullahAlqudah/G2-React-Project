<?php

namespace App\Http\Requests\Student;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class AnalyzeJobDescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Student;
    }

    public function rules(): array
    {
        return [
            'job_description' => [
                'required',
                'string',
                'min:30',
                'max:15000',
            ],
            'consent' => ['required', 'accepted'],
        ];
    }
}
