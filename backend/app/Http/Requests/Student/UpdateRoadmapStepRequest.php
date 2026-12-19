<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRoadmapStepRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Student middleware and locked ownership in the service.
    }

    public function rules(): array
    {
        return [
            'step_key' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/'],
            'status' => ['required', Rule::in(['pending', 'in_progress', 'completed'])],
            'expected_status' => ['required', Rule::in(['pending', 'in_progress', 'completed'])],
        ];
    }
}
