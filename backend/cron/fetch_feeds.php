<?php
declare(strict_types=1);

/**
 * Cron script: run every 5-10 minutes via PHP CLI
 * Example: */10 * * * * php /path/to/backend/cron/fetch_feeds.php
 */
require_once __DIR__ . '/../services/NewsCollector.php';

$inserted = NewsCollector::collectFromGdeltAndRss();
echo date('c') . " — Watch24 cron collected {$inserted} new articles.\n";
