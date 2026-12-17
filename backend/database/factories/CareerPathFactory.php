<?php

namespace Database\Factories;

use App\Models\CareerPath;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<CareerPath> */
class CareerPathFactory extends Factory
{
    protected $model = CareerPath::class;

    public function definition(): array
    {
        return ['title' => fake()->unique()->jobTitle(), 'description' => fake()->paragraph()];
    }
}
