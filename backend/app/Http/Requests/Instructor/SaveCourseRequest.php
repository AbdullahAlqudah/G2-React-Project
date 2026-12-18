<?php

namespace App\Http\Requests\Instructor;

use App\Enums\CourseLevel;
use App\Models\Course;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveCourseRequest extends FormRequest
{
    public function authorize(): bool
    {
        $course = $this->route('course');

        return $course ? Gate::allows('manage', $course) : Gate::allows('create', Course::class);
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:20000'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'level' => ['required', Rule::enum(CourseLevel::class)],
            'price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:99999999.99'],
            'is_free' => ['sometimes', 'boolean'],
            'skill_ids' => ['sometimes', 'array', 'max:100'],
            'skill_ids.*' => ['integer', 'distinct', 'exists:skills,id'],
            'thumbnail' => ['sometimes', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->has('is_free') && ! $validator->errors()->has('price')
                && $this->boolean('is_free') !== ((float) $this->input('price') === 0.0)) {
                $validator->errors()->add('price', 'Enter zero for a free course or a positive price for a paid course.');
            }
        }];
    }
}
