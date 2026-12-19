<?php

namespace App\Http\Requests\Marketplace;

use App\Models\Enrollment;
use Illuminate\Foundation\Http\FormRequest;

class FreeEnrollmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Enrollment::class) ?? false;
    }

    public function rules(): array
    {
        return array_fill_keys(['user_id', 'course_id', 'price', 'total', 'currency', 'status', 'order_item_id'], 'prohibited');
    }
}
