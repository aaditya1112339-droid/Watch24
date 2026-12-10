<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

$pdo = getWatch24Pdo();
$action = $_GET['action'] ?? '';
$body = getJsonBody();

if ($action === 'register' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $name  = trim((string)($body['name'] ?? ''));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $pass  = (string)($body['password'] ?? '');
    $cc    = strtoupper(trim((string)($body['countryCode'] ?? 'NP')));

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 6) {
        jsonResponse(['error' => 'Valid name, email, and password (min 6 chars) are required'], 400);
    }

    $hash = password_hash($pass, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare('INSERT INTO users (name, email, password_hash, role, country_code) VALUES (?, ?, ?, ?, ?)');
    try {
        $stmt->execute([$name, $email, $hash, 'user', substr($cc, 0, 2)]);
    } catch (PDOException $e) {
        jsonResponse(['error' => 'Account already exists'], 409);
    }
    $id = $pdo->lastInsertId();
    $token = issueWatch24Token(['sub' => $id, 'email' => $email, 'role' => 'user', 'name' => $name]);
    jsonResponse(['token' => $token, 'user' => ['id' => $id, 'name' => $name, 'email' => $email, 'role' => 'user', 'countryCode' => $cc]], 201);
}

if ($action === 'login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $pass  = (string)($body['password'] ?? '');
    $stmt  = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($pass, (string)$user['password_hash'])) {
        jsonResponse(['error' => 'Invalid email or password'], 401);
    }
    $token = issueWatch24Token(['sub' => $user['id'], 'email' => $user['email'], 'role' => $user['role'], 'name' => $user['name']]);
    jsonResponse(['token' => $token, 'user' => ['id' => $user['id'], 'name' => $user['name'], 'email' => $user['email'], 'role' => $user['role'], 'countryCode' => $user['country_code']]]);
}

jsonResponse(['error' => 'Unsupported auth action'], 400);
