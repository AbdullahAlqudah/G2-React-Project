<?php

namespace App\Services\Instructor;

use App\Enums\Difficulty;
use App\Enums\QuestionType;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class QuestionData
{
    public static function rules(): array
    {
        return [
            'question' => ['required', 'string', 'max:5000'],
            'type' => ['required', Rule::enum(QuestionType::class)],
            'options' => ['required_if:type,mcq', 'nullable', 'array', 'list', 'min:2', 'max:8'],
            'correct_answer' => ['required_if:type,mcq,true_false', 'nullable', 'array', 'list', 'size:1'],
            'grading_criteria' => ['required_if:type,written', 'nullable', 'string', 'max:5000'],
            'explanation' => ['nullable', 'string', 'max:5000'],
            'marks' => ['required', 'numeric', 'decimal:0,2', 'between:0.01,999999.99'],
            'difficulty' => ['required', Rule::enum(Difficulty::class)],
            'skill_id' => ['nullable', 'integer', 'exists:skills,id'],
        ];
    }

    public static function validate(array $input): array
    {
        $data = Validator::make($input, self::rules())->validate();
        $options = $data['options'] ?? null;
        $answer = $data['correct_answer'][0] ?? null;

        if ($data['type'] === QuestionType::Mcq->value) {
            Validator::make(['options' => $options], ['options.*' => ['required', 'string', 'max:1000', 'distinct:ignore_case']])->validate();
            if (! in_array($answer, $options, true)) {
                throw ValidationException::withMessages(['correct_answer' => 'Choose one of the available answer options.']);
            }
        }

        if ($data['type'] === QuestionType::TrueFalse->value) {
            if (! is_bool($answer)) {
                throw ValidationException::withMessages(['correct_answer' => 'Choose true or false.']);
            }
            $options = [true, false];
        }

        $written = $data['type'] === QuestionType::Written->value;

        return [
            ...$data,
            'options' => $written ? null : $options,
            'correct_answer' => $written ? null : [$answer],
            'grading_criteria' => $written ? $data['grading_criteria'] : null,
            'explanation' => $data['explanation'] ?? null,
            'skill_id' => $data['skill_id'] ?? null,
        ];
    }
}
