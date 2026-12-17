<?php

namespace Database\Factories;

use App\Models\AiSession;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<AiSession> */
class AiSessionFactory extends Factory
{
    protected $model = AiSession::class;

    public function definition(): array
    {
        return ['user_id' => User::factory(), 'course_id' => null, 'lesson_id' => null, 'career_path_id' => null, 'type' => fake()->randomElement(['skill_gap', 'mock_interview', 'study_chat', 'admin_insights', 'course_recommendations']), 'input' => ['prompt' => 'Development fixture'], 'result' => ['summary' => 'No external AI call made'], 'status' => 'completed'];
    }
}
