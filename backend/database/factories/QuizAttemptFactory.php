<?php

namespace Database\Factories;

use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<QuizAttempt> */
class QuizAttemptFactory extends Factory
{
    protected $model = QuizAttempt::class;

    public function definition(): array
    {
        return ['user_id' => User::factory(), 'quiz_id' => Quiz::factory(), 'question_snapshot' => [['id' => 1, 'question' => 'Fixture question']], 'answers' => [['question_id' => 1, 'answer' => 'A']], 'skill_scores' => ['General' => 80], 'ai_feedback' => ['summary' => 'Development fixture'], 'score' => 80, 'total_marks' => 100, 'passed' => true, 'status' => 'graded', 'started_at' => now()->subHour(), 'submitted_at' => now()];
    }
}
