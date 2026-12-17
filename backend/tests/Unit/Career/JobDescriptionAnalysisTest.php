<?php

namespace Tests\Unit\Career;

use App\Services\AI\GeminiService;
use App\Services\AI\JobDescriptionAnalysisService;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class JobDescriptionAnalysisTest extends TestCase
{
    private GeminiService $gemini;

    private JobDescriptionAnalysisService $service;

    private string $jobDescription =
        'We are hiring a Junior Backend Developer. '
        .'Required skills: PHP, Laravel, MySQL and Git. '
        .'Preferred skills: Docker and AWS.';

    protected function setUp(): void
    {
        parent::setUp();

        $this->gemini = Mockery::mock(GeminiService::class);

        $this->service = new JobDescriptionAnalysisService(
            $this->gemini
        );
    }

    private function validAnalysis(): array
    {
        return [
            'job_title' => 'Junior Backend Developer',
            'summary' => 'Backend development position',
            'required_skills' => [
                'PHP',
                'Laravel',
                'MySQL',
                'Git',
            ],
            'preferred_skills' => [
                'Docker',
                'AWS',
            ],
            'soft_skills' => [
                'Communication',
            ],
            'responsibilities' => [
                'Develop REST APIs',
            ],
            'experience_required' => '',
            'education_required' => '',
            'seniority_level' => 'Junior',
            'certifications_required' => [],
        ];
    }

    public function test_it_analyzes_valid_job_description(): void
    {
        $analysis = $this->validAnalysis();

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->withArgs(function ($prompt) {
                return str_contains(
                    $prompt,
                    $this->jobDescription
                );
            })
            ->andReturn($analysis);

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');

        $result = $this->service->analyze(
            $this->jobDescription
        );

        $this->assertSame(
            'gemini-3.5-flash-lite',
            $result['model']
        );

        $this->assertSame(
            $analysis,
            $result['analysis']
        );
    }

    public function test_it_separates_required_and_preferred_skills(): void
    {
        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($this->validAnalysis());

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');

        $result = $this->service->analyze(
            $this->jobDescription
        );

        $this->assertSame(
            ['PHP', 'Laravel', 'MySQL', 'Git'],
            $result['analysis']['required_skills']
        );

        $this->assertSame(
            ['Docker', 'AWS'],
            $result['analysis']['preferred_skills']
        );

        $this->assertNotContains(
            'Docker',
            $result['analysis']['required_skills']
        );
    }

    public function test_it_rejects_empty_job_description(): void
    {
        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze('');
    }

    public function test_it_rejects_whitespace_only_description(): void
    {
        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze(str_repeat(' ', 100));
    }

    public function test_it_rejects_description_shorter_than_30_characters(): void
    {
        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze('PHP Developer');
    }

    public function test_it_rejects_description_longer_than_15000_characters(): void
    {
        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze(
            str_repeat('A', 15001)
        );
    }

    public function test_it_rejects_incomplete_ai_response(): void
    {
        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn([
                'job_title' => 'Backend Developer',
            ]);

        $this->expectException(RuntimeException::class);

        $this->service->analyze(
            $this->jobDescription
        );
    }

    public function test_it_rejects_invalid_required_skills_type(): void
    {
        $analysis = $this->validAnalysis();

        $analysis['required_skills'] = 'PHP, Laravel';

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze(
            $this->jobDescription
        );
    }

    public function test_it_rejects_non_string_skill_values(): void
    {
        $analysis = $this->validAnalysis();

        $analysis['required_skills'] = [
            'PHP',
            123,
            ['Laravel'],
        ];

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze(
            $this->jobDescription
        );
    }

    public function test_it_rejects_invalid_job_title_type(): void
    {
        $analysis = $this->validAnalysis();

        $analysis['job_title'] = ['Backend Developer'];

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze(
            $this->jobDescription
        );
    }

    public function test_it_accepts_empty_optional_fields(): void
    {
        $analysis = $this->validAnalysis();

        $analysis['preferred_skills'] = [];
        $analysis['soft_skills'] = [];
        $analysis['responsibilities'] = [];
        $analysis['experience_required'] = '';
        $analysis['education_required'] = '';
        $analysis['certifications_required'] = [];

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');

        $result = $this->service->analyze(
            $this->jobDescription
        );

        $this->assertEmpty(
            $result['analysis']['preferred_skills']
        );

        $this->assertEmpty(
            $result['analysis']['certifications_required']
        );

        $this->assertSame(
            '',
            $result['analysis']['experience_required']
        );
    }

    public function test_it_handles_gemini_failure(): void
    {
        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andThrow(
                new RuntimeException('AI service unavailable')
            );

        $this->expectException(RuntimeException::class);

        $this->expectExceptionMessage(
            'AI service unavailable'
        );

        $this->service->analyze(
            $this->jobDescription
        );
    }
}
