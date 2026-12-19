<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    // Allow guests to submit registration requests.
    // public function authorize(): bool
    // {
    //     return true;
    // }

    // Normalize the email address before validation.
    protected function prepareForValidation(): void
    {
        if (is_string($this->email)) {
            $this->merge([
                'email' => strtolower(trim($this->email)),
            ]);
        }
    }

    // Define registration validation rules.
    public function rules(): array
    {
        return [
            // Validate the user's full name.
            'name' => ['required', 'string', 'max:255'],

            // Ensure the email is valid and unique.
            'email' => [
                'required',
                'email',
                'max:255',
                'unique:users,email',
            ],

            // Require a confirmed password with letters and numbers.
            'password' => [
                'required',
                'confirmed',
                Password::min(8)
                    ->letters()
                    ->numbers(),
            ],

            // Allow registration as a student or instructor only.
            'role' => [
                'required',
                Rule::in(['student', 'instructor']),
            ],

            // Prevent users from controlling account status.
            'status' => ['prohibited'],

            // Prevent instructors from approving their own accounts.
            'instructor_status' => ['prohibited'],

            // Prevent users from verifying their own email addresses.
            'email_verified_at' => ['prohibited'],
        ];
    }
}
