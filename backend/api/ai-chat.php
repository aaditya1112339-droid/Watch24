<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/GeminiService.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    jsonResponse(['error' => 'POST required'], 405);
}

$body = getJsonBody();
$question = trim((string)($body['message'] ?? ''));
if ($question === '') {
    jsonResponse(['error' => 'Question message is required'], 400);
}

$pdo = getWatch24Pdo();
$recent = $pdo->query('SELECT title, publisher, original_url, published_at FROM news ORDER BY published_at DESC LIMIT 8')->fetchAll();
$contextJson = json_encode($recent);

$prompt = "Question: {$question}\nCollected Watch24 Articles: {$contextJson}\nReturn JSON with retrievedFacts (array), aiExplanation (string), and citations (array of {title, publisher, url}).";
$result = GeminiService::generate(
    $prompt,
    'You are the Watch24 Intelligence Assistant. Ground all claims in provided Watch24 sources and never invent URLs.'
);

if (isset($result['error'])) {
    jsonResponse($result, 503);
}
jsonResponse($result);
