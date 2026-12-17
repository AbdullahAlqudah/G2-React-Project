<?php

namespace Database\Factories;

use App\Models\Quiz;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Quiz> */
class QuizFactory extends Factory
{
    protected $model = Quiz::class;

    public function definition(): array
    {
        return ['course_id' => null, 'lesson_id' => null, 'career_path_id' => null, 'created_by' => User::factory()->instructor()->approvedInstructor(), 'title' => fake()->sentence(3), 'instructions' => fake()->sentence(), 'type' => 'course', 'duration_minutes' => 30, 'passing_grade' => 60, 'is_published' => true];
    }
}
