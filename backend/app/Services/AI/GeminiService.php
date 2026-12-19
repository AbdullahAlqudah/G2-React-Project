<?php

namespace App\Services\AI;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use JsonException;
use RuntimeException;

class GeminiService
{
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
        array $schema = []
    ): string {
        $this->loadConfiguration();

        $this->usedModel = null;

        if (empty($this->apiKey)) {
            throw new RuntimeException('Gemini API key is missing.');
        }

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
        foreach ($this->models as $model) {

            if (! preg_match('/^[a-zA-Z0-9._-]+$/', $model)) {
                Log::warning('Invalid Gemini model configuration.');

                continue;
            }

            try {
                $response = Http::acceptJson()
                    ->withHeaders([
                        'x-goog-api-key' => $this->apiKey,
                    ])
                    ->connectTimeout(10)
                    ->timeout($this->timeout)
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

                if (in_array($response->status(), [429, 503], true)) {
                    usleep(500000);
                }

                continue;
            }
            $failureStatuses[] = $response->status();
            $candidate = $response->json('candidates.0', []);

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
                ->reject(fn ($part) => $part['thought'] ?? false)
                ->pluck('text')
                ->filter()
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
        array $schema = []
    ): array {
        return json_decode(
            $this->generate(
                $prompt,
                true,
                $attachments,
                $schema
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
        array $schema
    ): array {
        return $this->generateJson(
            $prompt,
            schema: $schema
        );
    }

    public function supportsStructuredGeneration(): bool
    {
        $this->loadConfiguration();

        return ! empty($this->apiKey)
            && ! empty($this->models);
    }
}
