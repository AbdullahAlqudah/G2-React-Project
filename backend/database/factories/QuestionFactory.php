<?php

namespace Database\Factories;

use App\Models\Question;
use App\Models\Quiz;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Question> */
class QuestionFactory extends Factory
{
    protected $model = Question::class;

    public function definition(): array
    {
        return ['quiz_id' => Quiz::factory(), 'skill_id' => null, 'created_by' => User::factory()->instructor()->approvedInstructor(), 'question' => fake()->sentence().'?', 'type' => 'mcq', 'options' => ['A', 'B', 'C', 'D'], 'correct_answer' => ['A'], 'grading_criteria' => null, 'explanation' => fake()->sentence(), 'marks' => 1, 'difficulty' => 'beginner', 'is_ai_generated' => false];
    }
}
