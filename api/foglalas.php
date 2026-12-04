<?php
// Foglalás rögzítése a DigitHotelben (WEBSERVICE 19).
// Egyelőre csak 2027. áprilisra: a DigitHotel-hozzáférés eddig az időszakig szól.
declare(strict_types=1);

require __DIR__ . '/digithotel-konyvtar-v1.php';

const FOGLALAS_KEZDET = '2027-04-01';
const FOGLALAS_VEG = '2027-05-01';
const MAX_EJSZAKA = 14;
const MAX_FELNOTT = 6;
const MAX_GYEREK = 4;

function sendJson(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

/** A végpont csak a honlapról érkező, mértékkel küldött kéréseket fogadja. */
function keresVedelem(string $ip): void
{
    $eredet = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($eredet !== '') {
        $host = strtolower((string) parse_url($eredet, PHP_URL_HOST));
        $honlapok = ['nova-house.13.140.182.77.sslip.io', 'novahousekarcag.hu', 'www.novahousekarcag.hu'];
        if (!in_array($host, $honlapok, true)) {
            sendJson(['error' => 'A kérés nem a honlapról érkezett.'], 403);
        }
    }

    // Óránként legfeljebb 30 próbát fogadunk egy látogatótól.
    $fajl = sys_get_temp_dir() . '/digithotel-rate-' . md5($ip) . '.json';
    $ido = time();
    $adat = is_file($fajl) ? json_decode((string) file_get_contents($fajl), true) : null;
    if (!is_array($adat) || $ido - (int) ($adat['ido'] ?? 0) > 3600) {
        $adat = ['ido' => $ido, 'proba' => 0];
    }
    if ((int) ($adat['proba'] ?? 0) >= 30) {
        sendJson(['error' => 'Túl sok kérés érkezett rövid idő alatt. Várjatok egy kicsit, vagy hívjátok a panziót.'], 429);
    }
    $adat['proba'] = (int) ($adat['proba'] ?? 0) + 1;
    @file_put_contents($fajl, json_encode($adat), LOCK_EX);
}

function szoveg(string $ertek, int $min, int $max): string
{
    $tisztitott = trim(preg_replace('/\s+/u', ' ', $ertek) ?? '');
    $hossz = mb_strlen($tisztitott);
    if ($hossz < $min || $hossz > $max) {
        throw new InvalidArgumentException('hibas_mezo');
    }
    return $tisztitott;
}

function validalas(array $be): array
{
    if (!digithotelDatum($be['erkezes']) || !digithotelDatum($be['tavozas'])) {
        throw new InvalidArgumentException('hibas_datum');
    }
    if ($be['erkezes'] < FOGLALAS_KEZDET || $be['tavozas'] > FOGLALAS_VEG || $be['tavozas'] <= $be['erkezes']) {
        throw new InvalidArgumentException('idoszak');
    }
    $ejszaka = (int) ((strtotime($be['tavozas']) - strtotime($be['erkezes'])) / 86400);
    if ($ejszaka > MAX_EJSZAKA) {
        throw new InvalidArgumentException('tul_hosszu');
    }

    $felnott = filter_var($be['felnott'], FILTER_VALIDATE_INT);
    $gyerek = filter_var($be['gyerek'], FILTER_VALIDATE_INT);
    if ($felnott === false || $felnott < 1 || $felnott > MAX_FELNOTT
        || $gyerek === false || $gyerek < 0 || $gyerek > MAX_GYEREK) {
        throw new InvalidArgumentException('hibas_letszam');
    }
    if (!ctype_digit((string) $be['kat_id'])) {
        throw new InvalidArgumentException('hibas_szoba');
    }
    if (filter_var($be['email'], FILTER_VALIDATE_EMAIL) === false) {
        throw new InvalidArgumentException('hibas_email');
    }
    if (!preg_match('/^[0-9+()\s.-]{6,30}$/u', $be['telefon'])) {
        throw new InvalidArgumentException('hibas_telefon');
    }
    if (!preg_match('/^[0-9]{4}$/', $be['iranyitoszam']) || !preg_match('/^[A-Za-z]{2}$/', $be['orszag'])) {
        throw new InvalidArgumentException('hibas_cim');
    }

    return [
        'erkezes' => $be['erkezes'],
        'tavozas' => $be['tavozas'],
        'ejszaka' => $ejszaka,
        'kat_id' => $be['kat_id'],
        'felnott' => $felnott,
        'gyerek' => $gyerek,
        'nev' => szoveg($be['nev'], 2, 80),
        'email' => $be['email'],
        'telefon' => szoveg($be['telefon'], 6, 30),
        'orszag' => strtoupper($be['orszag']),
        'iranyitoszam' => $be['iranyitoszam'],
        'varos' => szoveg($be['varos'], 2, 60),
        'cim' => szoveg($be['cim'], 3, 120),
    ];
}

function naploz(array $be, string $eredmeny, string $reszlet): void
{
    // Személyes adatot nem írunk a naplóba, csak a foglalás körülményeit.
    $sor = json_encode([
        'ido' => date('c'),
        'erkezes' => $be['erkezes'] ?? null,
        'tavozas' => $be['tavozas'] ?? null,
        'kat_id' => $be['kat_id'] ?? null,
        'felnott' => $be['felnott'] ?? null,
        'gyerek' => $be['gyerek'] ?? null,
        'eredmeny' => $eredmeny,
        'reszlet' => $reszlet,
    ], JSON_UNESCAPED_UNICODE);
    @file_put_contents(sys_get_temp_dir() . '/digithotel-foglalas-naplo.jsonl', $sor . "\n", FILE_APPEND | LOCK_EX);
}

header('X-Content-Type-Options: nosniff');
$ip = trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')[0]) ?: ($_SERVER['REMOTE_ADDR'] ?? 'ismeretlen');
keresVedelem($ip);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    sendJson(['error' => 'Csak POST kérés fogadható.'], 405);
}

$nyers = file_get_contents('php://input');
$be = json_decode((string) $nyers, true);
if (!is_array($be)) {
    sendJson(['error' => 'Értelmezhetetlen kérés.'], 400);
}

// Hiányzó mező helyett üres szöveg megy a validációba, így nem keletkezik figyelmeztetés.
$mezok = ['erkezes', 'tavozas', 'felnott', 'gyerek', 'kat_id', 'nev', 'email', 'telefon', 'orszag', 'iranyitoszam', 'varos', 'cim'];
$be = array_map('strval', array_merge(array_fill_keys($mezok, ''), array_intersect_key($be, array_flip($mezok))));

try {
    $adat = validalas($be);
} catch (InvalidArgumentException $e) {
    sendJson(['error' => $e->getMessage()], 422);
} catch (Throwable $e) {
    sendJson(['error' => 'hibas_mezo'], 422);
}

try {
    // Az árat és a szabad helyet mindig frissen, a foglalási rendszerből vesszük.
    $szabad = digithotelSzabadSzobak($adat['erkezes'], $adat['tavozas']);
    $valasztott = null;
    foreach ($szabad as $sor) {
        if (is_array($sor) && (string) ($sor['kat_id'] ?? '') === $adat['kat_id']) {
            $valasztott = $sor;
        }
    }
    if ($valasztott === null || (int) ($valasztott['szabad_szoba'] ?? 0) < 1) {
        naploz($adat, 'elutasitva', 'nincs szabad szoba');
        sendJson(['error' => 'Erre az időszakra már nincs szabad szoba ebből a típusból.'], 409);
    }

    $ar = (int) ($valasztott['teljes_ar'] ?? 0);
    if ($ar <= 0) {
        naploz($adat, 'elutasitva', 'nincs ár');
        sendJson(['error' => 'A foglalási rendszer nem adott árat ehhez a szobához.'], 502);
    }

    $valasz = digithotelHivas([
        'WEBSERVICE' => '19',
        'DATUM1' => $adat['erkezes'],
        'DATUM2' => $adat['tavozas'],
        'KAT_ID' => $adat['kat_id'],
        'GUEST_NAME' => $adat['nev'],
        'GUEST_EMAIL' => $adat['email'],
        'GUEST_PHONE' => $adat['telefon'],
        'GUEST_COUNTRY' => $adat['orszag'],
        'GUEST_CCODE' => $adat['iranyitoszam'],
        'GUEST_CITY' => $adat['varos'],
        'GUEST_ADDRESS' => $adat['cim'],
        'PERSON' => (string) $adat['felnott'],
        'PERSON2' => (string) $adat['gyerek'],
        'PRICE' => (string) $ar,
    ], ujraproba: false);

    naploz($adat, 'rogzitve', $valasz);
    sendJson([
        'ok' => true,
        'szoba' => $valasztott['nev'] ?? $valasztott['kod'],
        'ar' => $ar,
        'ejszaka' => $adat['ejszaka'],
        'valasz' => $valasz,
    ]);
} catch (DigitHotelHiba $e) {
    // Ha a rögzítő hívás válasza bizonytalan, a vendég ne küldje el újra azonnal.
    naploz($adat, 'hiba', $e->getMessage());
    $status = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 502;
    sendJson([
        'error' => 'A foglalási rendszer nem erősítette meg a foglalást. Írjatok nekünk, és ellenőrizzük, hogy létrejött-e.',
        'rendszer_hiba' => $e->getMessage(),
    ], $status);
}
