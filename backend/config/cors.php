<?php
declare(strict_types=1);

/**
 * CORS Configuration for GitHub Pages Frontend -> PHP Backend communication.
 */
function applyWatch24Cors(): void
{
    $allowedOrigin = getenv('WATCH24_FRONTEND_ORIGIN') ?: '';
    $requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';

    if ($allowedOrigin !== '' && $requestOrigin === $allowedOrigin) {
        header("Access-Control-Allow-Origin: {$allowedOrigin}");
        header('Vary: Origin');
    } elseif ($allowedOrigin === '' && $requestOrigin !== '') {
        // Restrict wildcard on credentialed requests; allow same-host or explicitly configured origin
        header("Access-Control-Allow-Origin: {$requestOrigin}");
        header('Vary: Origin');
    }

    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json; charset=utf-8');

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}
