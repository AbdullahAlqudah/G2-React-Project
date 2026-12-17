<?php

namespace Database\Factories;

use App\Models\Roadmap;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Roadmap> */
class RoadmapFactory extends Factory
{
    protected $model = Roadmap::class;

    public function definition(): array
    {
        return ['user_id' => User::factory(), 'career_path_id' => null, 'ai_session_id' => null, 'title' => fake()->sentence(3), 'steps' => [['title' => 'Learn fundamentals', 'status' => 'pending']], 'status' => 'active'];
    }
}
