<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Course> */
class CourseFactory extends Factory
{
    protected $model = Course::class;

    public function definition(): array
    {
        return ['instructor_id' => User::factory()->instructor()->approvedInstructor(), 'category_id' => Category::factory(), 'title' => fake()->unique()->sentence(4), 'description' => fake()->paragraph(), 'thumbnail' => null, 'price' => fake()->randomFloat(2, 0, 199), 'level' => fake()->randomElement(['beginner', 'intermediate', 'advanced']), 'status' => fake()->randomElement(['draft', 'published'])];
    }

    public function published(): static
    {
        return $this->state(fn () => ['status' => 'published']);
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => 'draft']);
    }

    public function free(): static
    {
        return $this->state(fn () => ['price' => 0]);
    }

    public function paid(): static
    {
        return $this->state(fn () => ['price' => fake()->randomFloat(2, 20, 199)]);
    }
}
