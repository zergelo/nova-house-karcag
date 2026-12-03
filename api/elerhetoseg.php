<?php
// DigitHotel availability proxy. The verification code stays server-side.
declare(strict_types=1);

const DIGITHOTEL_URL = 'https://www.digithotel.eu/service/request_handler.php';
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
    $code = getenv('DIGITHOTEL_KOD');
    if ($code === false || $code === '') {
        sendJson(['error' => 'A foglalási rendszer nincs beállítva.'], 503);
    }

    $params = [
        'PRE' => 'karcag',
        'KOD' => $code,
        'WEBSERVICE' => (string) $webservice,
        'DATUM1' => $from,
        'DATUM2' => $to,
    ];
    $query = http_build_query($params);
    $cacheFile = sys_get_temp_dir() . '/digithotel-' . md5($query) . '.json';

    if (is_file($cacheFile) && time() - filemtime($cacheFile) < CACHE_TTL) {
        $cached = json_decode((string) file_get_contents($cacheFile), true);
        if (is_array($cached)) {
            return $cached;
        }
    }

    $ch = curl_init(DIGITHOTEL_URL);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $query,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_USERAGENT => 'NovaHouse-Karcag-web',
    ]);
    $raw = curl_exec($ch);
    $errno = curl_errno($ch);
    curl_close($ch);

    if ($raw === false || $errno !== 0) {
        // Egy gyors újrapróbálás átugorja az átmeneti hibákat.
        $ch = curl_init(DIGITHOTEL_URL);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $query,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_USERAGENT => 'NovaHouse-Karcag-web',
        ]);
        $raw = curl_exec($ch);
        $errno = curl_errno($ch);
        curl_close($ch);
        if ($raw === false || $errno !== 0) {
            sendJson(['error' => 'A foglalási rendszer most nem válaszolt. Írjatok nekünk a dátumokkal.'], 502);
        }
    }

    $parts = explode('#', (string) $raw, 2);
    if (count($parts) !== 2 || $parts[0] !== '1') {
        sendJson(['error' => 'A foglalási rendszer hibát jelzett.'], 502);
    }

    $rows = json_decode($parts[1], true);
    if (!is_array($rows)) {
        sendJson(['error' => 'Értelmezhetetlen válasz a foglalási rendszertől.'], 502);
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
