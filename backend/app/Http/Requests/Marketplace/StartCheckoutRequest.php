<?php

namespace App\Http\Requests\Marketplace;

use App\Models\SavedCourse;
use Illuminate\Foundation\Http\FormRequest;

class StartCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', SavedCourse::class) ?? false;
    }

    public function rules(): array
    {
        return array_fill_keys(['total', 'price', 'currency', 'user_id', 'course_id', 'items'], 'prohibited');
    }
}
