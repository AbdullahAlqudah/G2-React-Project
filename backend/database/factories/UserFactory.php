<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'role' => 'student',
            'status' => 'active',
            'instructor_status' => null,
        ];
    }

    public function student(): static
    {
        return $this->state(fn () => ['role' => 'student', 'instructor_status' => null]);
    }

    public function instructor(): static
    {
        return $this->state(fn () => ['role' => 'instructor']);
    }

    public function admin(): static
    {
        return $this->state(fn () => ['role' => 'admin', 'instructor_status' => null]);
    }

    public function approvedInstructor(): static
    {
        return $this->instructor()->state(fn () => ['instructor_status' => 'approved']);
    }

    public function pendingInstructor(): static
    {
        return $this->instructor()->state(fn () => ['instructor_status' => 'pending']);
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
}
