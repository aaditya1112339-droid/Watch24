<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';
require_once __DIR__ . '/../services/NewsCollector.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

$admin = requireWatch24Auth(true);
$pdo = getWatch24Pdo();
$action = $_GET['action'] ?? 'overview';

if ($action === 'overview' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $users      = $pdo->query('SELECT id, name, email, role, country_code, created_at FROM users ORDER BY created_at DESC LIMIT 100')->fetchAll();
    $sources    = $pdo->query('SELECT * FROM news_sources')->fetchAll();
    $publishers = $pdo->query('SELECT * FROM publishers ORDER BY region, country_name, name')->fetchAll();
    $categories = $pdo->query('SELECT * FROM categories')->fetchAll();
    $ads        = $pdo->query('SELECT * FROM advertisements ORDER BY created_at DESC')->fetchAll();
    $logs       = $pdo->query('SELECT * FROM admin_logs ORDER BY created_at DESC LIMIT 50')->fetchAll();
    jsonResponse(compact('users', 'sources', 'publishers', 'categories', 'ads', 'logs'));
}

if ($action === 'add_publisher' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = readJsonBody();
    $name = trim((string)($body['name'] ?? ''));
    $countryCode = strtoupper(trim((string)($body['countryCode'] ?? '')));
    $feedUrl = trim((string)($body['feedUrl'] ?? ''));
    if ($name === '' || $countryCode === '' || !isSafeHttpUrl($feedUrl)) {
        jsonResponse(['error' => 'Valid name, countryCode, and http(s) feedUrl are required'], 400);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO publishers (name, country_code, country_name, region, scope, city, language_code, language_name, feed_type, feed_url, reliability_score, access_restrictions, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
    );
    $stmt->execute([
        $name,
        $countryCode,
        trim((string)($body['countryName'] ?? $countryCode)),
        in_array($body['region'] ?? '', ['Asia', 'Europe', 'America', 'Africa', 'Oceania', 'Global'], true) ? $body['region'] : 'Global',
        in_array($body['scope'] ?? '', ['national', 'regional', 'local', 'global'], true) ? $body['scope'] : 'national',
        !empty($body['city']) ? trim((string)$body['city']) : null,
        strtolower(trim((string)($body['language'] ?? 'en'))),
        trim((string)($body['languageName'] ?? 'English')),
        'rss',
        $feedUrl,
        max(10, min(100, (int)($body['reliabilityScore'] ?? 80))),
        trim((string)($body['accessRestrictions'] ?? 'Public RSS')),
    ]);

    $log = $pdo->prepare('INSERT INTO admin_logs (actor_email, action, details) VALUES (?, ?, ?)');
    $log->execute([$admin['email'], 'ADD_PUBLISHER', "Added {$name} ({$countryCode})"]);

    jsonResponse(['ok' => true, 'id' => (int)$pdo->lastInsertId()], 201);
}

if ($action === 'toggle_publisher' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = readJsonBody();
    $id = (int)($body['id'] ?? 0);
    $enabled = !empty($body['enabled']) ? 1 : 0;
    if ($id <= 0) {
        jsonResponse(['error' => 'Valid publisher id required'], 400);
    }
    $stmt = $pdo->prepare('UPDATE publishers SET enabled = ? WHERE id = ?');
    $stmt->execute([$enabled, $id]);
    jsonResponse(['ok' => true]);
}

if ($action === 'collect' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $count = NewsCollector::collectFromGdeltAndRss();
    $stmt = $pdo->prepare('INSERT INTO admin_logs (actor_email, action, details) VALUES (?, ?, ?)');
    $stmt->execute([$admin['email'], 'MANUAL_COLLECTION', "Inserted {$count} new articles"]);
    jsonResponse(['ok' => true, 'inserted' => $count]);
}

jsonResponse(['error' => 'Unsupported admin action'], 400);
