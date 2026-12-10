<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

try {
    $pdo = getWatch24Pdo();
    $country   = isset($_GET['country']) ? strtoupper(trim((string)$_GET['country'])) : '';
    $region    = isset($_GET['region']) ? trim((string)$_GET['region']) : '';
    $language  = isset($_GET['language']) ? strtolower(trim((string)$_GET['language'])) : '';
    $scope     = isset($_GET['scope']) ? strtolower(trim((string)$_GET['scope'])) : '';
    $publisher = isset($_GET['publisher']) ? trim((string)$_GET['publisher']) : '';
    $q         = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
    $sort      = isset($_GET['sort']) ? trim((string)$_GET['sort']) : 'balanced';
    $limit     = min(120, max(1, (int)($_GET['limit'] ?? 60)));

    $sql = 'SELECT n.*, c.name AS category_name FROM news n LEFT JOIN categories c ON n.category_id = c.id WHERE 1=1';
    $params = [];

    if ($country !== '' && $country !== 'ALL' && $country !== 'GLOBAL') {
        $sql .= ' AND n.country_code = ?';
        $params[] = $country;
    }
    if ($region !== '' && $region !== 'ALL' && $region !== 'All') {
        $sql .= ' AND n.region = ?';
        $params[] = $region;
    }
    if ($language !== '' && $language !== 'all') {
        $sql .= ' AND n.language_code = ?';
        $params[] = $language;
    }
    if ($scope !== '' && $scope !== 'all') {
        $sql .= ' AND n.scope = ?';
        $params[] = $scope;
    }
    if ($publisher !== '' && $publisher !== 'ALL') {
        $sql .= ' AND n.publisher = ?';
        $params[] = $publisher;
    }
    if ($q !== '') {
        $like = '%' . $q . '%';
        $sql .= ' AND (n.title LIKE ? OR n.description LIKE ? OR n.publisher LIKE ? OR n.city LIKE ?)';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }

    if ($sort === 'important') {
        $sql .= ' ORDER BY n.importance_score DESC, n.published_at DESC';
    } else {
        $sql .= ' ORDER BY n.published_at DESC';
    }
    $sql .= ' LIMIT ' . $limit;

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    jsonResponse(['articles' => $stmt->fetchAll()]);
} catch (Throwable $e) {
    jsonResponse(['error' => 'Failed to query news feed'], 500);
}
