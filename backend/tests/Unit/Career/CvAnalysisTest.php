<?php

namespace Tests\Unit\Career;

use App\Models\User;
use App\Services\AI\CvAnalysisService;
use App\Services\AI\GeminiService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class CvAnalysisTest extends TestCase
{
    private CvAnalysisService $service;

    private GeminiService $gemini;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $this->gemini = Mockery::mock(GeminiService::class);

        $this->service = new CvAnalysisService(
            $this->gemini
        );

        $this->user = new User([
            'cv_path' => 'cvs/test-cv.pdf',
        ]);
    }

    private function validAnalysis(): array
    {
        return [
            'summary' => 'Junior Backend Developer',
            'technical_skills' => [
                'PHP',
                'Laravel',
                'MySQL',
            ],
            'soft_skills' => [
                'Communication',
                'Teamwork',
            ],
            'experience' => [
                [
                    'role' => 'Developer Trainee',
                    'duration' => '4 months',
                    'description' => 'Backend development',
                ],
            ],
            'education' => [
                [
                    'degree' => 'Bachelor',
                    'field' => 'Software Engineering',
                ],
            ],
            'certifications' => [],
            'projects' => [
                [
                    'name' => 'CareerPath AI',
                    'technologies' => [
                        'Laravel',
                        'React',
                    ],
                ],
            ],
            'languages' => [
                'Arabic',
                'English',
            ],
            'suggested_career_paths' => [
                'Backend Developer',
            ],
        ];
    }

    private function createPdf(): void
    {
        Storage::disk('local')->put(
            'cvs/test-cv.pdf',
            '%PDF-1.4 fake PDF content'
        );
    }

    public function test_it_analyzes_valid_cv(): void
    {
        $this->createPdf();

        $analysis = $this->validAnalysis();

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->withArgs(function ($prompt, $attachments) {
                return is_string($prompt)
                    && $attachments[0]['inlineData']['mimeType']
                        === 'application/pdf'
                    && base64_decode(
                        $attachments[0]['inlineData']['data']
                    ) === '%PDF-1.4 fake PDF content';
            })
            ->andReturn($analysis);

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');

        $result = $this->service->analyze($this->user);

        $this->assertSame(
            'gemini-3.5-flash-lite',
            $result['model']
        );

        $this->assertSame(
            $analysis,
            $result['analysis']
        );

        $this->assertContains(
            'Laravel',
            $result['analysis']['technical_skills']
        );
    }

    public function test_it_rejects_user_without_cv(): void
    {
        $this->user->cv_path = null;

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_missing_cv_file(): void
    {
        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_non_pdf_extension(): void
    {
        $this->user->cv_path = 'cvs/test-cv.txt';

        Storage::disk('local')->put(
            'cvs/test-cv.txt',
            'This is a text file'
        );

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_invalid_pdf_content(): void
    {
        Storage::disk('local')->put(
            'cvs/test-cv.pdf',
            'This is not a PDF file'
        );

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_cv_larger_than_five_mb(): void
    {
        Storage::disk('local')->put(
            'cvs/test-cv.pdf',
            '%PDF-1.4 '.str_repeat(
                'A',
                6 * 1024 * 1024
            )
        );

        $this->gemini
            ->shouldNotReceive('generateJson');

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_incomplete_ai_response(): void
    {
        $this->createPdf();

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn([
                'summary' => 'Incomplete analysis',
            ]);

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_invalid_skills_type(): void
    {
        $this->createPdf();

        $analysis = $this->validAnalysis();

        $analysis['technical_skills'] = 'PHP, Laravel';

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_invalid_summary_type(): void
    {
        $this->createPdf();

        $analysis = $this->validAnalysis();

        $analysis['summary'] = ['Invalid summary'];

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_handles_gemini_failure(): void
    {
        $this->createPdf();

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

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_non_string_technical_skills(): void
    {
        $this->createPdf();

        $analysis = $this->validAnalysis();

        $analysis['technical_skills'] = [
            'PHP',
            123,
            true,
        ];

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_rejects_invalid_experience_structure(): void
    {
        $this->createPdf();

        $analysis = $this->validAnalysis();

        $analysis['experience'] = [
            ['role' => 'Developer'],
        ];

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($analysis);

        $this->expectException(RuntimeException::class);

        $this->service->analyze($this->user);
    }

    public function test_it_reuses_cached_cv_analysis(): void
    {
        Cache::flush();

        $this->createPdf();

        $this->gemini
            ->shouldReceive('generateJson')
            ->once()
            ->andReturn($this->validAnalysis());

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->once()
            ->andReturn('gemini-3.5-flash-lite');

        $first = $this->service->analyze($this->user);

        $second = $this->service->analyze($this->user);

        $this->assertSame($first, $second);
    }

    public function test_changed_cv_triggers_new_analysis(): void
    {
        Cache::flush();

        $this->createPdf();

        $firstAnalysis = $this->validAnalysis();

        $secondAnalysis = $this->validAnalysis();

        $secondAnalysis['technical_skills'][] = 'Docker';

        $this->gemini
            ->shouldReceive('generateJson')
            ->twice()
            ->andReturn(
                $firstAnalysis,
                $secondAnalysis
            );

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->twice()
            ->andReturn('gemini-3.5-flash-lite');

        $first = $this->service->analyze($this->user);

        Storage::disk('local')->put(
            $this->user->cv_path,
            '%PDF-1.4 updated CV content'
        );

        $second = $this->service->analyze($this->user);

        $this->assertNotSame($first, $second);

        $this->assertContains(
            'Docker',
            $second['analysis']['technical_skills']
        );
    }

    public function test_cv_cache_is_isolated_between_users(): void
    {
        Cache::flush();

        $this->createPdf();

        $this->user->id = 1;

        $otherUser = clone $this->user;

        $otherUser->id = 2;

        $this->gemini
            ->shouldReceive('generateJson')
            ->twice()
            ->andReturn($this->validAnalysis());

        $this->gemini
            ->shouldReceive('getUsedModel')
            ->twice()
            ->andReturn('gemini-3.5-flash-lite');

        $first = $this->service->analyze($this->user);

        $second = $this->service->analyze($otherUser);

        $this->assertSame($first, $second);
    }
}
