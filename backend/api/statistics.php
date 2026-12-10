<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

try {
    $pdo = getWatch24Pdo();
    $articleCount = (int)$pdo->query('SELECT COUNT(*) FROM news')->fetchColumn();
    $eventCount   = (int)$pdo->query('SELECT COUNT(*) FROM events')->fetchColumn();
    $wbStats      = $pdo->query("SELECT * FROM statistics WHERE country_code = 'WLD' ORDER BY data_year DESC LIMIT 12")->fetchAll();
    jsonResponse([
        'platformMetrics' => [
            'totalArticles' => $articleCount,
            'totalEvents'   => $eventCount,
        ],
        'worldBankIndicators' => $wbStats,
    ]);
} catch (Throwable $e) {
    jsonResponse(['error' => 'Failed to load statistics'], 500);
}
