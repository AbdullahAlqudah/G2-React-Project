<?php

namespace Tests\Feature\Career;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\AiSession;
use App\Models\CareerPath;
use App\Models\User;
use App\Services\AI\GeminiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class MockInterviewTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private CareerPath $careerPath;

    private GeminiService $gemini;

    private string $url = '/api/student/mock-interviews';

    protected function setUp(): void
    {
        parent::setUp();

        $this->student = User::factory()->create([
            'role' => UserRole::Student,
            'status' => UserStatus::Active,
        ]);

        $this->careerPath = CareerPath::factory()->create([
            'title' => 'Backend Developer',
        ]);

        $this->gemini = Mockery::mock(GeminiService::class);

        $this->app->instance(
            GeminiService::class,
            $this->gemini
        );
    }

    private function settings(): array
    {
        return [
            'career_path_id' => $this->careerPath->id,
            'level' => 'junior',
            'interview_type' => 'technical',
            'questions_count' => 5,
            'consent' => true,
        ];
    }

    private function questions(): array
    {
        return [
            [
                'id' => 1,
                'question' => 'What is PHP?',
                'category' => 'Programming',
                'expected_answer' => 'A scripting language.',
            ],
            [
                'id' => 2,
                'question' => 'What is Laravel?',
                'category' => 'Frameworks',
                'expected_answer' => 'A PHP framework.',
            ],
            [
                'id' => 3,
                'question' => 'What is SQL?',
                'category' => 'Databases',
                'expected_answer' => 'Structured Query Language.',
            ],
            [
                'id' => 4,
                'question' => 'What is REST?',
                'category' => 'APIs',
                'expected_answer' => 'An architectural style.',
            ],
            [
                'id' => 5,
                'question' => 'What is Git?',
                'category' => 'Version Control',
                'expected_answer' => 'A version control system.',
            ],
        ];
    }

    private function answers(): array
    {
        return array_map(
            fn ($question) => [
                'question_id' => $question['id'],
                'answer' => $question['expected_answer'],
            ],
            $this->questions()
        );
    }

    private function evaluation(): array
    {
        return [
            'question_evaluations' => array_map(
                fn ($question) => [
                    'question_id' => $question['id'],
                    'score' => 8,
                    'feedback' => 'Good answer.',
                    'improved_answer' => $question['expected_answer'],
                ],
                $this->questions()
            ),
            'strengths' => ['Technical knowledge'],
            'weaknesses' => ['Answer depth'],
            'recommendations' => ['Provide more examples'],
            'summary' => 'Good interview performance.',
        ];
    }

    private function createInterview(
        ?User $user = null,
        int $answered = 0,
        AiSessionStatus $status = AiSessionStatus::InProgress
    ): AiSession {
        return AiSession::create([
            'user_id' => ($user ?? $this->student)->id,
            'career_path_id' => $this->careerPath->id,
            'type' => AiSessionType::MockInterview,
            'status' => $status,
            'input' => [
                'career_path' => $this->careerPath->title,
                'level' => 'junior',
                'interview_type' => 'technical',
                'questions_count' => 5,
            ],
            'result' => [
                'questions' => $this->questions(),
                'answers' => array_slice(
                    $this->answers(),
                    0,
                    $answered
                ),
                'current_question' => $answered + 1,
                'evaluation' => null,
                'models' => [
                    'questions' => 'gemini-3.5-flash-lite',
                ],
            ],
        ]);
    }

    private function mockQuestionGeneration(): void
    {
        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn([
                'questions' => $this->questions(),
            ]);

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');
    }

    private function mockEvaluation(): void
    {
        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($this->evaluation());

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');
    }

    public function test_student_can_start_interview(): void
    {
        Sanctum::actingAs($this->student);

        $this->mockQuestionGeneration();

        $response = $this->postJson(
            $this->url,
            $this->settings()
        );

        $response
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'in_progress')
            ->assertJsonPath('data.questions_count', 5)
            ->assertJsonPath('data.answered_count', 0)
            ->assertJsonPath('data.current_question.id', 1)
            ->assertJsonPath('data.ready_to_finish', false);

        $this->assertDatabaseHas('ai_sessions', [
            'id' => $response->json('data.id'),
            'user_id' => $this->student->id,
            'type' => 'mock_interview',
            'status' => 'in_progress',
        ]);
    }

    public function test_expected_answers_are_hidden_during_interview(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview();

        $response = $this->getJson(
            "$this->url/{$session->id}"
        );

        $response->assertOk();

        $this->assertStringNotContainsString(
            'expected_answer',
            $response->getContent()
        );

        $this->assertStringNotContainsString(
            'A scripting language.',
            $response->getContent()
        );
    }

    public function test_student_can_submit_answer(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview();

        $this->gemini->shouldNotReceive('generateJson');

        $response = $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 1,
                'answer' => 'PHP is a scripting language.',
            ]
        );

        $response
            ->assertOk()
            ->assertJsonPath('data.answered_count', 1)
            ->assertJsonPath('data.current_question_number', 2)
            ->assertJsonPath('data.current_question.id', 2);

        $this->assertEquals(
            20,
            $response->json('data.progress')
        );

        $this->assertCount(
            1,
            $session->fresh()->result['answers']
        );
    }

    public function test_student_cannot_skip_questions(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview();

        $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 3,
                'answer' => 'Test answer',
            ]
        )->assertUnprocessable();

        $this->assertEmpty(
            $session->fresh()->result['answers']
        );
    }

    public function test_student_cannot_submit_duplicate_answer(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 1
        );

        $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 1,
                'answer' => 'Another answer',
            ]
        )->assertUnprocessable();

        $this->assertCount(
            1,
            $session->fresh()->result['answers']
        );
    }

    public function test_empty_answer_is_rejected(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview();

        $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 1,
                'answer' => '',
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('answer');
    }

    public function test_answer_length_is_validated(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview();

        $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 1,
                'answer' => str_repeat('A', 5001),
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('answer');
    }

    public function test_interview_cannot_finish_early(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 2
        );

        $this->gemini->shouldNotReceive('generateJson');

        $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertUnprocessable();

        $this->assertSame(
            AiSessionStatus::InProgress,
            $session->fresh()->status
        );
    }

    public function test_interview_is_ready_after_all_answers(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 4
        );

        $response = $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 5,
                'answer' => 'A version control system.',
            ]
        );

        $response
            ->assertOk()
            ->assertJsonPath('data.answered_count', 5)
            ->assertJsonPath('data.ready_to_finish', true);

        $this->assertEquals(
            100,
            $response->json('data.progress')
        );
    }

    public function test_student_can_finish_interview(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5
        );

        $this->mockEvaluation();

        $response = $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        );

        $response
            ->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath(
                'data.evaluation.max_score',
                50
            );

        $this->assertEquals(
            40,
            $response->json('data.evaluation.total_score')
        );

        $this->assertEquals(
            80,
            $response->json('data.final_score')
        );

        $this->assertSame(
            AiSessionStatus::Completed,
            $session->fresh()->status
        );
    }

    public function test_repeated_finish_does_not_call_ai_again(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5
        );

        $this->mockEvaluation();

        $first = $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertOk();

        $second = $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertOk();

        $this->assertEquals(
            $first->json('data.evaluation'),
            $second->json('data.evaluation')
        );
    }

    public function test_completed_interview_reveals_expected_answers(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5
        );

        $this->mockEvaluation();

        $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertOk();

        $this->getJson("$this->url/{$session->id}")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath(
                'data.questions.0.expected_answer',
                'A scripting language.'
            )
            ->assertJsonCount(5, 'data.answers')
            ->assertJsonCount(
                5,
                'data.evaluation.question_evaluations'
            );
    }

    public function test_completed_interview_rejects_new_answers(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5,
            status: AiSessionStatus::Completed
        );

        $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 5,
                'answer' => 'New answer',
            ]
        )->assertUnprocessable();
    }

    public function test_student_can_view_own_interview_history(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview();

        $other = User::factory()->create([
            'role' => UserRole::Student,
        ]);

        $this->createInterview($other);

        $this->getJson($this->url)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $session->id);
    }

    public function test_student_cannot_access_another_interview(): void
    {
        Sanctum::actingAs($this->student);

        $other = User::factory()->create([
            'role' => UserRole::Student,
        ]);

        $session = $this->createInterview($other);

        $this->getJson("$this->url/{$session->id}")
            ->assertNotFound();

        $this->postJson(
            "$this->url/{$session->id}/answer",
            [
                'question_id' => 1,
                'answer' => 'Test answer',
            ]
        )->assertNotFound();

        $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertNotFound();
    }

    public function test_guest_cannot_access_interviews(): void
    {
        $this->getJson($this->url)
            ->assertUnauthorized();

        $this->postJson(
            $this->url,
            $this->settings()
        )->assertUnauthorized();
    }

    public function test_instructor_cannot_access_interviews(): void
    {
        $instructor = User::factory()->create([
            'role' => UserRole::Instructor,
            'status' => UserStatus::Active,
        ]);

        Sanctum::actingAs($instructor);

        $this->getJson($this->url)
            ->assertForbidden();

        $this->postJson(
            $this->url,
            $this->settings()
        )->assertForbidden();
    }

    public function test_interview_requires_consent(): void
    {
        Sanctum::actingAs($this->student);

        $settings = $this->settings();

        unset($settings['consent']);

        $this->gemini->shouldNotReceive('generateJson');

        $this->postJson($this->url, $settings)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('consent');
    }

    public function test_finish_requires_consent(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5
        );

        $this->gemini->shouldNotReceive('generateJson');

        $this->postJson(
            "$this->url/{$session->id}/finish",
            []
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('consent');
    }

    public function test_invalid_interview_settings_are_rejected(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini->shouldNotReceive('generateJson');

        $this->postJson($this->url, [
            'career_path_id' => 999999,
            'level' => 'invalid',
            'interview_type' => 'invalid',
            'questions_count' => 100,
            'consent' => true,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'career_path_id',
                'level',
                'interview_type',
                'questions_count',
            ]);
    }

    public function test_question_generation_failure_is_saved(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andThrow(
                new RuntimeException('AI unavailable')
            );

        $this->postJson(
            $this->url,
            $this->settings()
        )->assertStatus(503);

        $this->assertDatabaseHas('ai_sessions', [
            'user_id' => $this->student->id,
            'type' => 'mock_interview',
            'status' => 'failed',
        ]);
    }

    public function test_evaluation_failure_allows_retry(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5
        );

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andThrow(
                new RuntimeException('AI unavailable')
            );

        $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertStatus(503);

        $this->assertSame(
            AiSessionStatus::InProgress,
            $session->fresh()->status
        );

        $this->assertCount(
            5,
            $session->fresh()->result['answers']
        );

        $this->mockEvaluation();

        $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');

    }

    public function test_stale_pending_interview_can_be_retried(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5,
            status: AiSessionStatus::Pending
        );

        $session->forceFill([
            'updated_at' => now()->subMinutes(11),
        ])->save();
        $session->refresh();

        $this->mockEvaluation();

        $response = $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        );

        $response
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');

        $this->assertEquals(
            80,
            $response->json('data.final_score')
        );

        $this->assertSame(
            AiSessionStatus::Completed,
            $session->fresh()->status
        );
    }

    public function test_recent_pending_interview_cannot_be_retried(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createInterview(
            answered: 5,
            status: AiSessionStatus::Pending
        );

        $session->forceFill([
            'updated_at' => now()->subMinutes(2),
        ])->save();

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->postJson(
            "$this->url/{$session->id}/finish",
            ['consent' => true]
        )->assertUnprocessable();

        $this->assertSame(
            AiSessionStatus::Pending,
            $session->fresh()->status
        );
    }
}
