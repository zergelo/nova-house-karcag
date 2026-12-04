<?php
// DigitHotel availability proxy. The verification code stays server-side.
declare(strict_types=1);

require __DIR__ . '/digithotel-konyvtar-v1.php';

const CACHE_TTL = 60;

function sendJson(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function fetchFromDigitHotel(int $webservice, string $from, string $to): array
{
    $query = http_build_query([
        'PRE' => 'karcag',
        'KOD' => digithotelKulcs(),
        'WEBSERVICE' => (string) $webservice,
        'DATUM1' => $from,
        'DATUM2' => $to,
    ]);
    $cacheFile = sys_get_temp_dir() . '/digithotel-' . md5($query) . '.json';

    if (is_file($cacheFile) && time() - filemtime($cacheFile) < CACHE_TTL) {
        $cached = json_decode((string) file_get_contents($cacheFile), true);
        if (is_array($cached)) {
            return $cached;
        }
    }

    try {
        $rows = json_decode(digithotelHivas([
            'WEBSERVICE' => (string) $webservice,
            'DATUM1' => $from,
            'DATUM2' => $to,
        ]), true);
        if (!is_array($rows)) {
            throw new DigitHotelHiba('Értelmezhetetlen válasz a foglalási rendszertől.');
        }
    } catch (DigitHotelHiba $e) {
        if ($e->getCode() === 503) {
            sendJson(['error' => 'A foglalási rendszer nincs beállítva.'], 503);
        }
        sendJson(['error' => 'A foglalási rendszer most nem válaszolt. Írjatok nekünk a dátumokkal.'], 502);
    }

    file_put_contents($cacheFile, json_encode($rows, JSON_UNESCAPED_UNICODE));
    return $rows;
}

$from = $_GET['datum1'] ?? '';
$to = $_GET['datum2'] ?? '';
$today = date('Y-m-d');
$pattern = '/^\d{4}-\d{2}-\d{2}$/';

if (!preg_match($pattern, $from) || !preg_match($pattern, $to)
    || !strtotime($from) || !strtotime($to)
    || $from < $today || $to <= $from
    || (strtotime($to) - strtotime($from)) > 60 * 86400) {
    sendJson(['error' => 'Maximum 60 éjszakára tudunk online árat mutatni. Hosszabb tartózkodáshoz írjatok nekünk.'], 422);
}

$mode = ($_GET['mod'] ?? 'arak') === 'napi' ? 2 : 4;
sendJson(['rows' => fetchFromDigitHotel($mode, $from, $to)]);
