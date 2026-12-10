<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

try {
    $pdo = getWatch24Pdo();
    $stmt = $pdo->query(
        'SELECT e.*, el.country_code, el.location_name, el.region, el.latitude, el.longitude, el.magnitude, el.depth_km
         FROM events e
         INNER JOIN event_locations el ON el.event_id = e.id
         ORDER BY e.importance_score DESC, e.published_at DESC
         LIMIT 60'
    );
    jsonResponse(['events' => $stmt->fetchAll()]);
} catch (Throwable $e) {
    jsonResponse(['error' => 'Failed to query events'], 500);
}
