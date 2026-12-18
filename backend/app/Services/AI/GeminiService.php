<?php

namespace App\Services\AI;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiService
{
    // Generate a structured JSON response from Gemini.
    public function generateJson(
        string $prompt,
        array $schema
    ): array {
        $apiKey = config('services.gemini.key');
        $model = config('services.gemini.model');

        if (blank($apiKey) || blank($model)) {
            throw new RuntimeException(
                'Gemini configuration is missing.'
            );
        }

        if (!preg_match('/^[a-zA-Z0-9._-]+$/', $model)) {
            throw new RuntimeException(
                'Invalid Gemini model configuration.'
            );
        }

        $baseUrl = rtrim(
            config('services.gemini.base_url'),
            '/'
        );

        $url = "{$baseUrl}/models/{$model}:generateContent";

        $response = Http::acceptJson()
            ->withHeaders([
                'x-goog-api-key' => $apiKey,
            ])
            ->connectTimeout(10)
            ->timeout(config('services.gemini.timeout', 60))
            ->post($url, [
                'contents' => [
                    [
                        'parts' => [
                            ['text' => $prompt],
                        ],
                    ],
                ],

                'generationConfig' => [
                    'temperature' => 0.2,
                    'maxOutputTokens' => 4096,
                    'responseMimeType' => 'application/json',
                    'responseSchema' => $schema,
                ],
            ]);

        if (!$response->successful()) {
            throw new RuntimeException(
                'Gemini request failed with status '
                . $response->status()
            );
        }

        if ($response->json('candidates.0.finishReason') !== 'STOP') {
            throw new RuntimeException(
                'Gemini response was incomplete.'
            );
        }

        $text = collect(
            $response->json('candidates.0.content.parts', [])
        )
            ->pluck('text')
            ->filter()
            ->implode('');

        if (blank($text)) {
            throw new RuntimeException(
                'Gemini returned an empty response.'
            );
        }

        $result = json_decode(
            $text,
            true,
            512,
            JSON_THROW_ON_ERROR
        );

        if (!is_array($result)) {
            throw new RuntimeException(
                'Invalid Gemini response format.'
            );
        }

        return $result;
    }
}