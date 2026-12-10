<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

try {
    $pdo = getWatch24Pdo();
    $code = isset($_GET['code']) ? strtoupper(trim((string)$_GET['code'])) : '';
    if ($code !== '') {
        $stmt = $pdo->prepare('SELECT * FROM countries WHERE code = ? OR iso3 = ? LIMIT 1');
        $stmt->execute([$code, $code]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonResponse(['error' => 'Country not found'], 404);
        }
        jsonResponse(['country' => $row]);
    }
    $stmt = $pdo->query('SELECT * FROM countries ORDER BY population DESC');
    jsonResponse(['countries' => $stmt->fetchAll()]);
} catch (Throwable $e) {
    jsonResponse(['error' => 'Failed to query countries'], 500);
}
