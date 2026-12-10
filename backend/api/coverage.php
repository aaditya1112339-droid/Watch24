<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

try {
    $pdo = getWatch24Pdo();

    $countriesWithArticles = (int)$pdo->query(
        "SELECT COUNT(DISTINCT country_code) FROM news WHERE country_code IS NOT NULL AND country_code <> '' AND country_code <> 'UN'"
    )->fetchColumn();

    $countriesWithPublishers = (int)$pdo->query(
        "SELECT COUNT(DISTINCT country_code) FROM publishers WHERE enabled = 1 AND country_code <> 'GLOBAL'"
    )->fetchColumn();

    $activePublishersCount = (int)$pdo->query(
        'SELECT COUNT(*) FROM publishers WHERE enabled = 1'
    )->fetchColumn();

    $healthyPublishersCount = (int)$pdo->query(
        "SELECT COUNT(*) FROM publishers WHERE enabled = 1 AND last_status = 'ok'"
    )->fetchColumn();

    $langsStmt = $pdo->query(
        'SELECT language_code AS code, language AS name, COUNT(*) AS count FROM news GROUP BY language_code, language ORDER BY count DESC'
    );
    $languagesAvailable = $langsStmt->fetchAll();

    $lastUpdate = $pdo->query('SELECT MAX(published_at) FROM news')->fetchColumn() ?: null;

    jsonResponse([
        'coverage' => [
            'countriesWithArticles'   => $countriesWithArticles,
            'countriesWithPublishers' => $countriesWithPublishers,
            'activePublishersCount'   => $activePublishersCount,
            'healthyPublishersCount'  => $healthyPublishersCount,
            'languagesAvailable'      => $languagesAvailable,
            'lastSuccessfulUpdate'    => $lastUpdate,
            'limitationsNote'         => 'Coverage depends on configured public RSS feeds and GDELT indexing. Languages or regions without active local feeds may have sparse local coverage until administrators add regional publishers.',
        ],
    ]);
} catch (Throwable $e) {
    jsonResponse(['error' => 'Failed to compute coverage transparency'], 500);
}
