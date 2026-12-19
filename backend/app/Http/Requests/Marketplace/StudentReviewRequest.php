<?php

namespace App\Http\Requests\Marketplace;

use App\Models\Review;
use Illuminate\Foundation\Http\FormRequest;

class StudentReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Review::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:2000'],
            'user_id' => ['prohibited'],
            'course_id' => ['prohibited'],
            'instructor_id' => ['prohibited'],
            'is_hidden' => ['prohibited'],
            'id' => ['prohibited'],
        ];
    }
}
