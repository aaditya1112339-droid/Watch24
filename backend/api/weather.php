<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../utils/response.php';

applyWatch24Cors();

$lat = filter_input(INPUT_GET, 'lat', FILTER_VALIDATE_FLOAT);
$lng = filter_input(INPUT_GET, 'lng', FILTER_VALIDATE_FLOAT);

if ($lat === false || $lng === false || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
    jsonResponse(['error' => 'Valid lat and lng query parameters are required'], 400);
}

$url = "https://api.open-meteo.com/v1/forecast?latitude={$lat}&longitude={$lng}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto";
$data = fetchRemoteJson($url, 6);
if (!$data) {
    jsonResponse(['error' => 'Open-Meteo service unavailable'], 503);
}
jsonResponse(['weather' => $data]);
