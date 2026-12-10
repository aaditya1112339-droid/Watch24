<?php
declare(strict_types=1);

require_once __DIR__ . '/../utils/response.php';

class GeminiService
{
    public static function generate(string $prompt, string $systemInstruction = ''): array
    {
        $apiKey = getenv('GEMINI_API_KEY');
        if (!$apiKey) {
            return ['error' => 'GEMINI_API_KEY is not configured on the PHP server.'];
        }

        $endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent';
        $payload = [
            'contents' => [['parts' => [['text' => $prompt]]]],
            'generationConfig' => ['responseMimeType' => 'application/json'],
        ];
        if ($systemInstruction !== '') {
            $payload['systemInstruction'] = ['parts' => [['text' => $systemInstruction]]];
        }

        $ch = curl_init($endpoint);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $apiKey,
            ],
            CURLOPT_POSTFIELDS => json_encode($payload),
        ]);
        $raw = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($raw === false || $httpCode >= 400) {
            return ['error' => "Gemini API returned HTTP {$httpCode}"];
        }
        $decoded = json_decode($raw, true);
        $text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? '{}';
        return json_decode($text, true) ?: ['raw' => $text];
    }
}
