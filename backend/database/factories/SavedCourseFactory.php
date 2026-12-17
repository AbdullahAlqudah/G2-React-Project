<?php

namespace Database\Factories;

use App\Models\Course;
use App\Models\SavedCourse;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SavedCourse> */
class SavedCourseFactory extends Factory
{
    protected $model = SavedCourse::class;

    public function definition(): array
    {
        return ['user_id' => User::factory(), 'course_id' => Course::factory(), 'type' => fake()->randomElement(['cart', 'wishlist'])];
    }
}
