<?php

namespace App\Services\AI;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use JsonException;
use RuntimeException;

class GeminiService
{
    private const LIMITS = [
        // Total seconds, output tokens (including thinking), maximum provider calls.
        'default' => [30, 4096, 3],
        'cv' => [45, 8192, 2],
        'job' => [25, 4096, 2],
        'interview_questions' => [35, 8192, 2],
        'interview_feedback' => [45, 12288, 2],
        'admin_insights' => [40, 8192, 2],
        'recommendations' => [20, 4096, 2],
        'roadmap' => [40, 8192, 2],
        'study' => [20, 4096, 2],
        'grading' => [40, 8192, 2],
        'quiz' => [40, 8192, 2],
    ];

    private string $apiKey;

    private array $models;

    private string $baseUrl;

    private int $timeout;

    private ?string $usedModel = null;

    public function __construct()
    {
        $this->loadConfiguration();
    }

    private function loadConfiguration(): void
    {
        $this->apiKey = (string) config('services.gemini.key');

        $this->models = array_values(array_unique(array_filter(
            config('services.gemini.models', [])
        )));

        $this->baseUrl = rtrim(
            config('services.gemini.base_url'),
            '/'
        );

        $this->timeout = config('services.gemini.timeout', 60);
    }

    public function generate(
        string $prompt,
        bool $json = false,
        array $attachments = [],
        array $schema = [],
        string $workflow = 'default'
    ): string {
        $this->loadConfiguration();

        $this->usedModel = null;

        if (empty($this->apiKey)) {
            throw new RuntimeException('Gemini API key is missing.');
        }

        [$seconds, $tokens, $maxCalls] = self::LIMITS[$workflow] ?? self::LIMITS['default'];
        $deadline = hrtime(true) + $seconds * 1_000_000_000;
        $models = array_slice(array_values(array_filter($this->models, fn ($model) => is_string($model) && preg_match('/^[a-zA-Z0-9._-]+$/', $model)
        )), 0, $maxCalls);

        $payload = ['contents' => [
            [
                'role' => 'user',
                'parts' => [
                    ['text' => $prompt],
                    ...$attachments,
                ],
            ],
        ],
            'generationConfig' => [
                'temperature' => 0.2,
                'maxOutputTokens' => $tokens,
            ],
        ];

        if ($json || ! empty($schema)) {
            $payload['generationConfig']['responseMimeType']
                = 'application/json';
        }

        if (! empty($schema)) {
            $payload['generationConfig']['responseSchema'] = $schema;
        }
        $failureStatuses = [];
        foreach ($models as $index => $model) {
            $remaining = ($deadline - hrtime(true)) / 1_000_000_000;
            if ($remaining < 0.1) {
                break;
            }

            // Reserve time for each available fallback if the current model stalls.
            $timeout = min(max(1, $this->timeout), $remaining / (count($models) - $index));

            try {
                $response = Http::acceptJson()
                    ->withHeaders([
                        'x-goog-api-key' => $this->apiKey,
                    ])
                    ->connectTimeout(min(5, $timeout))
                    ->timeout($timeout)
                    ->post(
                        "{$this->baseUrl}/models/{$model}:generateContent",
                        $payload
                    );

            } catch (ConnectionException $e) {
                Log::warning('Gemini connection failed.', [
                    'model' => $model,
                ]);
                $failureStatuses[] = 0;

                continue;
            }

            if ($response->failed()) {
                $failureStatuses[] = $response->status();

                Log::warning('Gemini model failed.', [
                    'model' => $model,
                    'status' => $response->status(),
                ]);

                if (in_array($response->status(), [401, 403], true)) {
                    throw new RuntimeException(
                        'Gemini request rejected. HTTP status: '
                        .$response->status()
                    );
                }

                // Invalid requests and quota replies with an explicit backoff should not be repeated.
                if (in_array($response->status(), [413, 422], true)
                    || ($response->status() === 429 && $response->header('Retry-After'))) {
                    break;
                }

                continue;
            }
            $failureStatuses[] = $response->status();
            $candidate = $response->json('candidates.0', []);

            if (! is_array($candidate)) {
                continue;
            }

            $finishReason = $candidate['finishReason'] ?? null;

            if (
                $response->json('promptFeedback.blockReason')
                || in_array($finishReason, [
                    'SAFETY',
                    'BLOCKLIST',
                    'PROHIBITED_CONTENT',
                    'SPII',
                    'RECITATION',
                ])
            ) {
                throw new RuntimeException(
                    'Gemini blocked the request.'
                );
            }

            if ($finishReason !== 'STOP') {
                Log::warning('Gemini response incomplete.', [
                    'model' => $model,
                    'finish_reason' => $finishReason,
                ]);

                continue;
            }

            $text = collect($candidate['content']['parts'] ?? [])
                ->filter(fn ($part) => is_array($part) && ! ($part['thought'] ?? false) && is_string($part['text'] ?? null))
                ->pluck('text')
                ->implode('');

            if (trim($text) === '') {
                continue;
            }

            if ($json || ! empty($schema)) {
                try {
                    $decoded = json_decode(
                        $text,
                        true,
                        512,
                        JSON_THROW_ON_ERROR
                    );

                    if (! is_array($decoded)) {
                        continue;
                    }

                } catch (JsonException $e) {
                    Log::warning('Gemini returned invalid JSON.', [
                        'model' => $model,
                    ]);

                    continue;
                }
            }

            $this->usedModel = $model;

            Log::info('Gemini request successful.', [
                'model' => $model,
            ]);

            return $text;
        }
        if (
            ! empty($failureStatuses)
            && count(array_unique($failureStatuses)) === 1
            && $failureStatuses[0] === 429
        ) {
            throw new RuntimeException(
                'Gemini request failed with status 429'
            );
        }

        throw new RuntimeException(
            'All Gemini models failed. AI service is unavailable.'
        );
    }

    public function generateJson(
        string $prompt,
        array $attachments = [],
        array $schema = [],
        string $workflow = 'default'
    ): array {
        return json_decode(
            $this->generate(
                $prompt,
                true,
                $attachments,
                $schema,
                $workflow
            ),
            true,
            512,
            JSON_THROW_ON_ERROR
        );
    }

    public function getUsedModel(): ?string
    {
        return $this->usedModel;
    }

    public function generateStructuredJson(
        string $prompt,
        array $schema,
        string $workflow = 'default'
    ): array {
        return $this->generateJson(
            $prompt,
            schema: $schema,
            workflow: $workflow
        );
    }

    public function supportsStructuredGeneration(): bool
    {
        $this->loadConfiguration();

        return ! empty($this->apiKey)
            && ! empty($this->models);
    }
}
