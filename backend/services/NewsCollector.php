<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/response.php';

class NewsCollector
{
    public static function collectFromGdeltAndRss(): int
    {
        $pdo = getWatch24Pdo();
        $inserted = 0;

        // 1. Multilingual Global GDELT DOC 2.0
        $gdeltUrl = 'https://api.gdeltproject.org/api/v2/doc/doc?query=(economy OR election OR climate OR technology OR disaster OR health)&mode=ArtList&maxrecords=45&format=json&sort=DateDesc';
        $gdelt = fetchRemoteJson($gdeltUrl, 8);
        if ($gdelt && !empty($gdelt['articles']) && is_array($gdelt['articles'])) {
            $stmt = $pdo->prepare(
                'INSERT IGNORE INTO news (external_hash, title, original_url, image_url, publisher, language, language_code, description, scope, region, severity, importance_score, published_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($gdelt['articles'] as $art) {
                $title = trim((string)($art['title'] ?? ''));
                $url   = trim((string)($art['url'] ?? ''));
                if ($title === '' || !isSafeHttpUrl($url)) {
                    continue;
                }
                $hash = sha1($url . '|' . $title);
                $pub  = preg_replace('/^www\./', '', (string)($art['domain'] ?? 'GDELT Source'));
                $lang = trim((string)($art['language'] ?? 'English')) ?: 'English';
                $langCode = strtolower(substr($lang, 0, 2));
                $img  = !empty($art['socialimage']) && isSafeHttpUrl((string)$art['socialimage']) ? (string)$art['socialimage'] : null;
                $ts   = !empty($art['seendate']) ? date('Y-m-d H:i:s', strtotime((string)$art['seendate']) ?: time()) : date('Y-m-d H:i:s');
                $stmt->execute([$hash, $title, $url, $img, $pub, $lang, $langCode, "{$pub} dispatch.", 'global', 'Global', 'Minor', 65, $ts]);
                $inserted += $stmt->rowCount();
            }
        }

        // 2. Dynamic Configurable Publisher Directory RSS Feeds
        $publishers = $pdo->query("SELECT * FROM publishers WHERE enabled = 1 AND feed_type = 'rss'")->fetchAll();
        $insertStmt = $pdo->prepare(
            'INSERT IGNORE INTO news (external_hash, title, original_url, publisher, publisher_id, language, language_code, description, country_code, city, scope, region, severity, importance_score, reliability_score, published_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $updatePub = $pdo->prepare(
            'UPDATE publishers SET last_fetched_at = NOW(), last_status = ?, error_count = ?, article_count = ? WHERE id = ?'
        );

        foreach ($publishers as $pub) {
            $feedUrl = (string)$pub['feed_url'];
            if (!isSafeHttpUrl($feedUrl)) {
                continue;
            }
            $ctx = stream_context_create(['http' => ['timeout' => 6, 'user_agent' => 'Watch24/2.0']]);
            $rssRaw = @file_get_contents($feedUrl, false, $ctx);
            if ($rssRaw === false) {
                $updatePub->execute(['error', (int)$pub['error_count'] + 1, (int)$pub['article_count'], (int)$pub['id']]);
                continue;
            }
            $xml = @simplexml_load_string($rssRaw);
            $items = [];
            if ($xml && isset($xml->channel->item)) {
                $items = $xml->channel->item;
            } elseif ($xml && isset($xml->entry)) {
                $items = $xml->entry;
            }
            $pubInserted = 0;
            foreach ($items as $item) {
                $title = trim((string)$item->title);
                $url   = trim((string)($item->link['href'] ?? $item->link));
                $desc  = trim(strip_tags((string)($item->description ?? $item->summary ?? '')));
                if ($title === '' || !isSafeHttpUrl($url)) {
                    continue;
                }
                $hash = sha1($url . '|' . $title);
                $rawDate = (string)($item->pubDate ?? $item->updated ?? '');
                $ts   = $rawDate !== '' ? date('Y-m-d H:i:s', strtotime($rawDate) ?: time()) : date('Y-m-d H:i:s');
                $cc   = $pub['country_code'] !== 'GLOBAL' ? $pub['country_code'] : null;
                $insertStmt->execute([
                    $hash,
                    $title,
                    $url,
                    $pub['name'],
                    (int)$pub['id'],
                    $pub['language_name'],
                    $pub['language_code'],
                    $desc,
                    $cc,
                    $pub['city'],
                    $pub['scope'],
                    $pub['region'],
                    'Moderate',
                    (int)$pub['reliability_score'] >= 90 ? 78 : 70,
                    (int)$pub['reliability_score'],
                    $ts,
                ]);
                $added = $insertStmt->rowCount();
                $inserted += $added;
                $pubInserted += $added;
            }
            $updatePub->execute(['ok', 0, (int)$pub['article_count'] + $pubInserted, (int)$pub['id']]);
        }

        return $inserted;
    }
}
