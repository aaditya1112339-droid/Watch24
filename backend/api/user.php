<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

$claims = requireWatch24Auth(false);
$pdo = getWatch24Pdo();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT n.* FROM saved_news s INNER JOIN news n ON n.id = s.news_id WHERE s.user_id = ? ORDER BY s.saved_at DESC'
    );
    $stmt->execute([$claims['sub']]);
    jsonResponse(['saved' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $body = getJsonBody();
    $cc = strtoupper(substr(trim((string)($body['countryCode'] ?? 'NP')), 0, 2));
    $stmt = $pdo->prepare('UPDATE users SET country_code = ? WHERE id = ?');
    $stmt->execute([$cc, $claims['sub']]);
    jsonResponse(['ok' => true, 'countryCode' => $cc]);
}

jsonResponse(['error' => 'Method not allowed'], 405);
