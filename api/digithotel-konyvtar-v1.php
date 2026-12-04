<?php
// DigitHotel webszolgáltatás közös hívófüggvényei. Az ellenőrző kód a szerveren marad.
declare(strict_types=1);

// A válasz tiszta JSON legyen: a hibák a szerver naplóba kerülnek.
ini_set('display_errors', '0');
ini_set('log_errors', '1');

const DIGITHOTEL_URL = 'https://www.digithotel.eu/service/request_handler.php';

/** A foglalási rendszer hibája vagy hiányzó beállítás. */
class DigitHotelHiba extends Exception
{
}

function digithotelKulcs(): string
{
    $code = getenv('DIGITHOTEL_KOD');
    if ($code === false || $code === '') {
        throw new DigitHotelHiba('A foglalási rendszer nincs beállítva.', 503);
    }
    return $code;
}

/**
 * Egy DigitHotel-hívás. Visszaadja a „1#…” válasz # utáni részét.
 *
 * Átmeneti kapcsolódási hibánál egyszer újrapróbál, kivéve, ha a hívás rögzít
 * valamit: egy bizonytalan kimenő foglalást nem szabad megismételni.
 */
function digithotelHivas(array $mezok, bool $ujraproba = true): string
{
    $mezok += ['PRE' => 'karcag', 'KOD' => digithotelKulcs()];
    $query = http_build_query($mezok);
    $raw = false;

    for ($proba = 0; $proba < ($ujraproba ? 2 : 1) && $raw === false; $proba++) {
        $ch = curl_init(DIGITHOTEL_URL);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $query,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_USERAGENT => 'NovaHouse-Karcag-web',
        ]);
        $raw = curl_exec($ch);
    }

    if ($raw === false) {
        throw new DigitHotelHiba('A foglalási rendszer most nem válaszolt.', 502);
    }

    $parts = explode('#', (string) $raw, 2);
    if (count($parts) !== 2 || $parts[0] !== '1') {
        throw new DigitHotelHiba('A foglalási rendszer hibát jelzett.', 502);
    }

    return $parts[1];
}

/** Az időszak alatt végig szabad szobák típusonként, a teljes árral (WEBSERVICE 4). */
function digithotelSzabadSzobak(string $erkezes, string $tavozas): array
{
    $rows = json_decode(digithotelHivas([
        'WEBSERVICE' => '4',
        'DATUM1' => $erkezes,
        'DATUM2' => $tavozas,
    ]), true);
    if (!is_array($rows)) {
        throw new DigitHotelHiba('Értelmezhetetlen válasz a foglalási rendszertől.', 502);
    }
    return $rows;
}

/** ÉÉÉÉ-HH-NN alakú, valódi naptári dátum-e. */
function digithotelDatum(string $datum): bool
{
    $format = 'Y-m-d';
    $ido = DateTime::createFromFormat('!' . $format, $datum);
    return $ido !== false && DateTime::getLastErrors() === false && $ido->format($format) === $datum;
}
