<?php

namespace App\Http\Requests\Marketplace;

use App\Models\SavedCourse;
use Illuminate\Foundation\Http\FormRequest;

class StoreCartRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', SavedCourse::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'course_id' => ['required', 'integer', 'min:1', 'max:'.PHP_INT_MAX],
            'user_id' => ['prohibited'],
            'type' => ['prohibited'],
            'price' => ['prohibited'],
            'total' => ['prohibited'],
            'currency' => ['prohibited'],
        ];
    }
}
