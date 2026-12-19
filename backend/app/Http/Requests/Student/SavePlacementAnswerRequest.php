<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;

class SavePlacementAnswerRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'question_id' => ['required', 'integer', 'min:1'],
            'answer' => ['present', 'nullable'],
            'user_id' => ['prohibited'], 'score' => ['prohibited'], 'correct_answer' => ['prohibited'],
            'skill_scores' => ['prohibited'], 'started_at' => ['prohibited'], 'submitted_at' => ['prohibited'],
            'question_snapshot' => ['prohibited'],
        ];
    }
}
