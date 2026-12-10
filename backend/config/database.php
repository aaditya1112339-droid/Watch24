<?php
declare(strict_types=1);

/**
 * Watch24 PDO MySQL Connection
 * Configure credentials via environment variables on your PHP host.
 */
function getWatch24Pdo(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('WATCH24_DB_HOST') ?: '127.0.0.1';
    $port = getenv('WATCH24_DB_PORT') ?: '3306';
    $db   = getenv('WATCH24_DB_NAME') ?: 'watch24';
    $user = getenv('WATCH24_DB_USER') ?: 'root';
    $pass = getenv('WATCH24_DB_PASS') ?: '';

    $dsn = "mysql:host={$host};port={$port};dbname={$db};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    return $pdo;
}
