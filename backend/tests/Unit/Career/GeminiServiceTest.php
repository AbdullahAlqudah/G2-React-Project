<?php

namespace Tests\Unit\Career;

use App\Services\AI\GeminiService;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class GeminiServiceTest extends TestCase
{
    private GeminiService $service;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.gemini.key' => 'fake-test-key',
            'services.gemini.models' => [
                'gemini-3.5-flash-lite',
                'gemini-3.5-flash',
                'gemini-2.5-flash',
            ],
            'services.gemini.base_url' => 'https://generativelanguage.googleapis.com/v1beta',
            'services.gemini.timeout' => 10,
        ]);

        Http::preventStrayRequests();

        $this->service = new GeminiService;
    }

    private function geminiResponse(string $text): array
    {
        return [
            'candidates' => [
                [
                    'content' => [
                        'parts' => [
                            ['text' => $text],
                        ],
                    ],
                    'finishReason' => 'STOP',
                ],
            ],
        ];
    }

    public function test_it_generates_text(): void
    {
        Http::fake([
            '*' => Http::response(
                $this->geminiResponse('Hello World'),
                200
            ),
        ]);

        $result = $this->service->generate('Say hello');

        $this->assertSame('Hello World', $result);

        $this->assertSame(
            'gemini-3.5-flash-lite',
            $this->service->getUsedModel()
        );

        Http::assertSentCount(1);
    }

    public function test_it_generates_json(): void
    {
        Http::fake([
            '*' => Http::response(
                $this->geminiResponse(
                    '{"career":"Backend Developer","skills":["PHP","Laravel"]}'
                ),
                200
            ),
        ]);

        $result = $this->service->generateJson(
            'Return career skills'
        );

        $this->assertSame(
            'Backend Developer',
            $result['career']
        );

        $this->assertSame(
            ['PHP', 'Laravel'],
            $result['skills']
        );

        Http::assertSent(function ($request) {
            return $request['generationConfig']['responseMimeType']
                === 'application/json';
        });
    }

    public function test_it_uses_second_model_when_first_fails(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push(['error' => 'Unavailable'], 503)
                ->push($this->geminiResponse('Fallback success'), 200),
        ]);

        $result = $this->service->generate('Test fallback');

        $this->assertSame('Fallback success', $result);

        $this->assertSame(
            'gemini-3.5-flash',
            $this->service->getUsedModel()
        );

        Http::assertSentCount(2);
    }

    public function test_it_uses_third_model_when_first_two_fail(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push(['error' => 'Unavailable'], 503)
                ->push(['error' => 'Not found'], 404)
                ->push($this->geminiResponse('Third model success'), 200),
        ]);

        $result = $this->service->generate('Test fallback');

        $this->assertSame('Third model success', $result);

        $this->assertSame(
            'gemini-2.5-flash',
            $this->service->getUsedModel()
        );

        Http::assertSentCount(3);
    }

    public function test_it_fails_when_all_models_fail(): void
    {
        Http::fake([
            '*' => Http::response(
                ['error' => 'Unavailable'],
                503
            ),
        ]);

        try {
            $this->service->generate('Test');

            $this->fail('Expected RuntimeException');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString(
                'All Gemini models failed',
                $exception->getMessage()
            );
        }

        Http::assertSentCount(3);

        $this->assertNull(
            $this->service->getUsedModel()
        );
    }

    public function test_it_rejects_missing_api_key(): void
    {
        config(['services.gemini.key' => '']);

        Http::fake();

        $service = new GeminiService;

        try {
            $service->generate('Test');

            $this->fail('Expected RuntimeException');
        } catch (RuntimeException $exception) {
            $this->assertNotEmpty(
                $exception->getMessage()
            );
        }

        Http::assertNothingSent();
    }

    public function test_it_does_not_retry_unauthorized_requests(): void
    {
        Http::fake([
            '*' => Http::response(
                ['error' => 'Unauthorized'],
                401
            ),
        ]);

        try {
            $this->service->generate('Test');

            $this->fail('Expected RuntimeException');
        } catch (RuntimeException $exception) {
            $this->assertNotEmpty(
                $exception->getMessage()
            );
        }

        Http::assertSentCount(1);
    }

    public function test_it_falls_back_when_json_is_invalid(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push(
                    $this->geminiResponse('Invalid JSON'),
                    200
                )
                ->push(
                    $this->geminiResponse('{"success":true}'),
                    200
                ),
        ]);

        $result = $this->service->generateJson('Return JSON');

        $this->assertTrue($result['success']);

        $this->assertSame(
            'gemini-3.5-flash',
            $this->service->getUsedModel()
        );

        Http::assertSentCount(2);
    }

    public function test_it_falls_back_when_response_is_empty(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push($this->geminiResponse(''), 200)
                ->push(
                    $this->geminiResponse('Valid response'),
                    200
                ),
        ]);

        $result = $this->service->generate('Test');

        $this->assertSame('Valid response', $result);

        Http::assertSentCount(2);
    }

    public function test_it_handles_rate_limit_using_fallback(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push(['error' => 'Rate limit'], 429)
                ->push(
                    $this->geminiResponse('Fallback response'),
                    200
                ),
        ]);

        $result = $this->service->generate('Test');

        $this->assertSame('Fallback response', $result);

        $this->assertSame(
            'gemini-3.5-flash',
            $this->service->getUsedModel()
        );

        Http::assertSentCount(2);
    }

    public function test_it_sends_pdf_attachments(): void
    {
        Http::fake([
            '*' => Http::response(
                $this->geminiResponse('{"summary":"CV analyzed"}'),
                200
            ),
        ]);

        $attachments = [
            [
                'inlineData' => [
                    'mimeType' => 'application/pdf',
                    'data' => base64_encode('fake-pdf-content'),
                ],
            ],
        ];

        $result = $this->service->generateJson(
            'Analyze CV',
            $attachments
        );

        $this->assertSame(
            'CV analyzed',
            $result['summary']
        );

        Http::assertSent(function ($request) {
            return $request['contents'][0]['parts'][1]['inlineData']['mimeType'] === 'application/pdf';
        });
    }

    public function test_it_rejects_safety_blocked_responses(): void
    {
        Http::fake([
            '*' => Http::response([
                'candidates' => [
                    ['finishReason' => 'SAFETY'],
                ],
            ], 200),
        ]);

        try {
            $this->service->generate('Test');

            $this->fail('Expected RuntimeException');
        } catch (RuntimeException $exception) {
            $this->assertNotEmpty(
                $exception->getMessage()
            );
        }

        Http::assertSentCount(1);
    }

    public function test_it_falls_back_when_model_returns_400(): void
    {
        $models = config('services.gemini.models');

        Http::fake([
            "*/models/{$models[0]}:generateContent" => Http::response([
                'error' => [
                    'message' => 'Unsupported model configuration',
                ],
            ], 400),

            "*/models/{$models[1]}:generateContent" => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => 'Fallback successful'],
                            ],
                        ],
                        'finishReason' => 'STOP',
                    ],
                ],
            ], 200),
        ]);

        $gemini = new GeminiService;

        $result = $gemini->generate('Say hello');

        $this->assertSame('Fallback successful', $result);

        $this->assertSame(
            $models[1],
            $gemini->getUsedModel()
        );

        Http::assertSentCount(2);
    }

    public function test_workflow_limits_fallback_calls_and_output_tokens(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push(['error' => 'Unavailable'], 503)
                ->push($this->geminiResponse('not json'))
                ->push($this->geminiResponse('{}')),
        ]);

        try {
            $this->service->generateJson('Study prompt', workflow: 'study');
            $this->fail('Expected the workflow budget to run out.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('All Gemini models failed', $exception->getMessage());
        }

        Http::assertSentCount(2);
        Http::assertSent(fn ($request) => $request['generationConfig']['maxOutputTokens'] === 4096);
    }

    public function test_rate_limit_with_retry_after_does_not_send_another_request(): void
    {
        Http::fake(['*' => Http::response([], 429, ['Retry-After' => '60'])]);

        try {
            $this->service->generateJson('Quiz prompt', workflow: 'quiz');
            $this->fail('Expected rate limit to stop generation.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('429', $exception->getMessage());
        }

        Http::assertSentCount(1);
    }
}
