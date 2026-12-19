<?php

namespace App\Http\Resources;

use App\Enums\AiSessionStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MockInterviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $result = $this->result ?? [];
        $settings = $this->input ?? [];

        $completed =
            $this->status === AiSessionStatus::Completed;

        $questions = $result['questions'] ?? [];
        $answers = $result['answers'] ?? [];
        $current = $result['current_question'] ?? 1;

        $currentQuestion = $questions[$current - 1] ?? null;

        return [
            'id' => $this->id,

            'career_path_id' => $this->career_path_id,

            'career_path' => $settings['career_path'] ?? null,

            'level' => $settings['level'] ?? null,

            'interview_type' => $settings['interview_type'] ?? null,

            'status' => $this->status->value,

            'questions_count' => $settings['questions_count'] ?? count($questions),

            'answered_count' => count($answers),

            'current_question_number' => $current,

            'current_question' => $this->status === AiSessionStatus::InProgress
                && $currentQuestion
                ? [
                    'id' => $currentQuestion['id'],
                    'question' => $currentQuestion['question'],
                    'category' => $currentQuestion['category'],
                ]
                : null,

            'ready_to_finish' => $this->status === AiSessionStatus::InProgress
                && count($questions) > 0
                && count($answers) === count($questions),

            'progress' => count($questions) > 0
                ? round(
                    count($answers) / count($questions) * 100,
                    2
                )
                : 0,

            'questions' => $this->when(
                $completed,
                fn () => collect($questions)->map(
                    fn ($question) => [
                        'id' => $question['id'],
                        'question' => $question['question'],
                        'category' => $question['category'],
                        'expected_answer' => $question['expected_answer'],
                    ]
                )->values()->all()
            ),

            'answers' => $this->when(
                $completed,
                $answers
            ),

            'evaluation' => $this->when(
                $completed,
                $result['evaluation'] ?? null
            ),

            'final_score' => $completed
                ? ($result['evaluation']['final_score'] ?? null)
                : null,

            'created_at' => $this->created_at,

            'updated_at' => $this->updated_at,
        ];
    }
}
