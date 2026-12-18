<?php

namespace App\Http\Requests\Marketplace;

use App\Enums\CourseLevel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CourseListingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
            'category_id' => ['sometimes', 'integer', 'min:1'],
            'instructor_id' => ['sometimes', 'integer', 'min:1'],
            'level' => ['sometimes', Rule::enum(CourseLevel::class)],
            'price_type' => ['sometimes', Rule::in(['free', 'paid'])],
            'min_price' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99'],
            'max_price' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99', 'gte:min_price'],
            'min_rating' => ['sometimes', 'numeric', 'between:1,5'],
            'sort' => ['sometimes', Rule::in(['newest', 'price_asc', 'price_desc', 'rating_desc'])],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
            'per_page' => ['sometimes', 'integer', 'between:1,24'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('max_price') && ! $this->has('min_price')) {
            $this->merge(['min_price' => 0]);
        }
    }
}
