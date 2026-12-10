<?php
declare(strict_types=1);

require_once __DIR__ . '/../utils/response.php';

function getWatch24Secret(): string
{
    $secret = getenv('WATCH24_SESSION_SECRET');
    if ($secret && strlen($secret) >= 16) {
        return $secret;
    }
    throw new RuntimeException('WATCH24_SESSION_SECRET environment variable must be configured on the PHP host.');
}

function issueWatch24Token(array $claims, int $ttlSeconds = 604800): string
{
    $claims['exp'] = time() + $ttlSeconds;
    $encoded = rtrim(strtr(base64_encode(json_encode($claims)), '+/', '-_'), '=');
    $sig = hash_hmac('sha256', $encoded, getWatch24Secret(), true);
    $sigEncoded = rtrim(strtr(base64_encode($sig), '+/', '-_'), '=');
    return "{$encoded}.{$sigEncoded}";
}

function verifyWatch24Token(string $token): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        return null;
    }
    [$encoded, $sig] = $parts;
    $expected = rtrim(strtr(base64_encode(hash_hmac('sha256', $encoded, getWatch24Secret(), true)), '+/', '-_'), '=');
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $decoded = json_decode(base64_decode(strtr($encoded, '-_', '+/')), true);
    if (!is_array($decoded) || ($decoded['exp'] ?? 0) < time()) {
        return null;
    }
    return $decoded;
}

function requireWatch24Auth(bool $adminOnly = false): array
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!str_starts_with($header, 'Bearer ')) {
        jsonResponse(['error' => 'Authentication required'], 401);
    }
    $token = trim(substr($header, 7));
    $payload = verifyWatch24Token($token);
    if (!$payload) {
        jsonResponse(['error' => 'Invalid or expired session token'], 401);
    }
    if ($adminOnly && ($payload['role'] ?? '') !== 'admin') {
        jsonResponse(['error' => 'Administrator role required'], 403);
    }
    return $payload;
}
