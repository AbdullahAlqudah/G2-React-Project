<?php

namespace Tests\Feature\Career;

use App\Enums\AiSessionStatus;
use App\Enums\AiSessionType;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\AiSession;
use App\Models\CareerPath;
use App\Models\Skill;
use App\Models\User;
use App\Services\AI\GeminiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class CareerAnalysisTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private CareerPath $careerPath;

    private GeminiService $gemini;

    private string $url = '/api/student/career-analysis';

    private string $jobDescription =
        'We are hiring a Junior Backend Developer. '
        .'Required skills: PHP, Laravel, Docker and Redis. '
        .'Preferred skills: AWS and Linux.';

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $this->careerPath = CareerPath::factory()->create([
            'title' => 'Backend Developer',
        ]);

        foreach (['PHP', 'Laravel', 'Docker', 'Redis'] as $name) {
            $skill = Skill::factory()->create([
                'name' => $name,
            ]);

            $this->careerPath->skills()->attach($skill->id, [
                'required_level' => 'beginner',
            ]);
        }

        $this->student = User::factory()->create([
            'role' => UserRole::Student,
            'status' => UserStatus::Active,
            'career_path_id' => $this->careerPath->id,
            'cv_path' => 'cvs/test-cv.pdf',
        ]);

        Storage::disk('local')->put(
            'cvs/test-cv.pdf',
            '%PDF-1.4 fake PDF content'
        );

        $this->gemini = Mockery::mock(GeminiService::class);

        $this->app->instance(
            GeminiService::class,
            $this->gemini
        );
    }

    private function cvAnalysis(): array
    {
        return [
            'summary' => 'Junior Backend Developer',
            'technical_skills' => [
                'PHP',
                'Laravel',
                'Git',
                'AWS',
            ],
            'soft_skills' => ['Communication'],
            'experience' => [],
            'education' => [],
            'certifications' => [],
            'projects' => [],
            'languages' => ['Arabic', 'English'],
            'suggested_career_paths' => [
                'Backend Developer',
            ],
        ];
    }

    private function jobAnalysis(): array
    {
        return [
            'job_title' => 'Junior Backend Developer',
            'summary' => 'Backend development position',
            'required_skills' => [
                'PHP',
                'Laravel',
                'Docker',
                'Redis',
            ],
            'preferred_skills' => [
                'AWS',
                'Linux',
            ],
            'soft_skills' => [],
            'responsibilities' => [],
            'experience_required' => '',
            'education_required' => '',
            'seniority_level' => 'Junior',
            'certifications_required' => [],
        ];
    }

    private function createSession(
        ?User $user = null,
        AiSessionType $type = AiSessionType::SkillGap
    ): AiSession {
        return AiSession::create([
            'user_id' => ($user ?? $this->student)->id,
            'career_path_id' => $this->careerPath->id,
            'type' => $type,
            'status' => AiSessionStatus::Completed,
            'input' => [
                'target_type' => 'career_path',
            ],
            'result' => [
                'skill_gap' => [
                    'match_score' => 50,
                ],
            ],
        ]);
    }

    public function test_student_can_analyze_cv_against_career_path(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($this->cvAnalysis());

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');

        $response = $this->postJson(
            "$this->url/career-path",
            [
                'career_path_id' => $this->careerPath->id,
                'consent' => true,
            ]
        );

        $response
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.result.analysis_mode', 'personalized')
            ->assertJsonPath('data.type', 'skill_gap')
            ->assertJsonPath(
                'data.result.skill_gap.matched_count',
                2
            )
            ->assertJsonPath(
                'data.result.skill_gap.missing_count',
                2
            );

        $this->assertEquals(
            50,
            $response->json(
                'data.result.skill_gap.match_score'
            )
        );

        $this->assertDatabaseHas('ai_sessions', [
            'id' => $response->json('data.id'),
            'user_id' => $this->student->id,
            'career_path_id' => $this->careerPath->id,
            'type' => 'skill_gap',
            'status' => 'completed',
        ]);
    }

    public function test_student_can_analyze_cv_against_job_description(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldReceive('generateJson')
            ->twice()
            ->andReturn(
                $this->cvAnalysis(),
                $this->jobAnalysis()
            );

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->twice()
            ->andReturn('gemini-3.5-flash-lite');

        $response = $this->postJson(
            "$this->url/job-description",
            [
                'job_description' => $this->jobDescription,
                'consent' => true,
            ]
        );

        $response
            ->assertCreated()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.result.analysis_mode', 'personalized')
            ->assertJsonPath(
                'data.result.job_analysis.job_title',
                'Junior Backend Developer'
            )
            ->assertJsonPath(
                'data.result.skill_gap.missing_skills',
                ['Docker', 'Redis']
            );

        $this->assertEquals(
            50,
            $response->json(
                'data.result.skill_gap.match_score'
            )
        );

        $this->assertEquals(
            50,
            $response->json(
                'data.result.skill_gap.preferred_skills_analysis.match_score'
            )
        );

        $session = AiSession::findOrFail(
            $response->json('data.id')
        );

        $this->assertSame(
            AiSessionStatus::Completed,
            $session->status
        );

        $this->assertArrayNotHasKey(
            'job_description',
            $session->input
        );
    }

    public function test_student_can_view_own_analysis_history(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createSession();

        $other = User::factory()->create([
            'role' => UserRole::Student,
        ]);

        $this->createSession($other);

        $this->getJson($this->url)
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.total', 1)
            ->assertJsonPath(
                'data.data.0.id',
                $session->id
            );
    }

    public function test_student_can_view_own_analysis_details(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createSession();

        $this->getJson("$this->url/{$session->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $session->id)
            ->assertJsonPath(
                'data.result.skill_gap.match_score',
                50
            );
    }

    public function test_student_cannot_view_another_students_analysis(): void
    {
        Sanctum::actingAs($this->student);

        $other = User::factory()->create([
            'role' => UserRole::Student,
        ]);

        $session = $this->createSession($other);

        $this->getJson("$this->url/{$session->id}")
            ->assertNotFound();
    }

    public function test_nonexistent_analysis_returns_404(): void
    {
        Sanctum::actingAs($this->student);

        $this->getJson("$this->url/999999")
            ->assertNotFound();
    }

    public function test_analysis_history_excludes_mock_interviews(): void
    {
        Sanctum::actingAs($this->student);

        $session = $this->createSession();

        $interview = $this->createSession(
            $this->student,
            AiSessionType::MockInterview
        );

        $this->getJson($this->url)
            ->assertOk()
            ->assertJsonPath('data.total', 1)
            ->assertJsonPath(
                'data.data.0.id',
                $session->id
            );

        $this->getJson("$this->url/{$interview->id}")
            ->assertNotFound();
    }

    public function test_career_analysis_requires_consent(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('consent');
    }

    public function test_job_analysis_requires_consent(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->postJson("$this->url/job-description", [
            'job_description' => $this->jobDescription,
            'consent' => false,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('consent');
    }

    public function test_invalid_career_path_is_rejected(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->postJson("$this->url/career-path", [
            'career_path_id' => 999999,
            'consent' => true,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('career_path_id');
    }

    public function test_short_job_description_is_rejected(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->postJson("$this->url/job-description", [
            'job_description' => 'PHP Developer',
            'consent' => true,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('job_description');
    }

    public function test_career_path_without_cv_uses_only_catalog_requirements(): void
    {
        Sanctum::actingAs($this->student);
        $this->student->update(['cv_path' => null]);
        $this->gemini->shouldNotReceive('generateJson');

        $response = $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
            'consent' => true,
        ])->assertCreated()
            ->assertJsonPath('data.result.analysis_mode', 'general')
            ->assertJsonPath('data.result.target.title', 'Backend Developer')
            ->assertJsonPath('data.result.target.required_skills', ['Docker', 'Laravel', 'PHP', 'Redis'])
            ->assertJsonMissingPath('data.result.skill_gap')
            ->assertJsonMissingPath('data.result.cv_analysis');

        $this->getJson($this->url.'/'.$response->json('data.id'))
            ->assertOk()->assertJsonPath('data.result', $response->json('data.result'));
    }

    public function test_job_without_cv_extracts_only_target_requirements(): void
    {
        Sanctum::actingAs($this->student);
        $this->student->update(['cv_path' => null]);
        $this->gemini->shouldReceive('generateJson')->once()
            ->with(Mockery::type('string'), [], [], 'job')
            ->andReturn([...$this->jobAnalysis(), 'match_score' => 99]);
        $this->gemini->shouldReceive('getUsedModel')->once()->andReturn('test-model');

        $this->postJson("$this->url/job-description", [
            'job_description' => $this->jobDescription,
            'consent' => true,
        ])->assertCreated()
            ->assertJsonPath('data.result.analysis_mode', 'general')
            ->assertJsonPath('data.result.job_analysis', $this->jobAnalysis())
            ->assertJsonMissingPath('data.result.skill_gap')
            ->assertJsonMissingPath('data.result.cv_analysis');
    }

    public function test_missing_private_file_returns_general_analysis(): void
    {
        Sanctum::actingAs($this->student);
        Storage::disk('local')->delete('cvs/test-cv.pdf');
        $this->gemini->shouldNotReceive('generateJson');

        $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
            'consent' => true,
        ])->assertCreated()->assertJsonPath('data.result.analysis_mode', 'general');
    }

    public function test_cv_with_no_technical_evidence_produces_no_match_score(): void
    {
        Sanctum::actingAs($this->student);
        $this->gemini->shouldReceive('generateJson')->once()
            ->andReturn([...$this->cvAnalysis(), 'technical_skills' => []]);
        $this->gemini->shouldReceive('getUsedModel')->once()->andReturn('test-model');

        $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
            'consent' => true,
        ])->assertCreated()->assertJsonPath('data.result.analysis_mode', 'general')
            ->assertJsonMissingPath('data.result.skill_gap');
    }

    public function test_guest_cannot_access_analysis(): void
    {
        $this->getJson($this->url)
            ->assertUnauthorized();

        $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
            'consent' => true,
        ])->assertUnauthorized();
    }

    public function test_instructor_cannot_access_student_analysis(): void
    {
        $instructor = User::factory()->create([
            'role' => UserRole::Instructor,
            'status' => UserStatus::Active,
        ]);

        Sanctum::actingAs($instructor);

        $this->getJson($this->url)
            ->assertForbidden();

        $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
            'consent' => true,
        ])->assertForbidden();
    }

    public function test_ai_failure_is_saved_and_returns_503(): void
    {
        Sanctum::actingAs($this->student);

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andThrow(
                new RuntimeException('AI service unavailable')
            );

        $this->postJson("$this->url/career-path", [
            'career_path_id' => $this->careerPath->id,
            'consent' => true,
        ])->assertStatus(503);

        $this->assertDatabaseHas('ai_sessions', [
            'user_id' => $this->student->id,
            'career_path_id' => $this->careerPath->id,
            'type' => 'skill_gap',
            'status' => 'failed',
        ]);
    }
}
