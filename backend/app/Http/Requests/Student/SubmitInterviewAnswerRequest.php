<?php

namespace App\Http\Requests\Student;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class SubmitInterviewAnswerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Student;
    }

    public function rules(): array
    {
        return [
            'question_id' => [
                'required',
                'integer',
                'min:1',
                'max:15',
            ],
            'answer' => [
                'required',
                'string',
                'max:5000',
            ],
        ];
    }
}
