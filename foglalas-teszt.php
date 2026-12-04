<?php
// Védett tesztoldal a DigitHotel-foglalás kipróbálására. A nyilvános oldal nem linkeli.
declare(strict_types=1);

$varhato = getenv('DIGITHOTEL_TEST_KULCS');
$kulcs = $_GET['kulcs'] ?? '';
if ($varhato === false || $varhato === '' || !is_string($kulcs) || !hash_equals($varhato, $kulcs)) {
    http_response_code(404);
    exit;
}
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
?>
<!doctype html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Foglalási teszt · Nova House</title>
<style>
  :root { --ink: #172a47; --clay: #805626; --line: #cdd1d5; --ok: #1f6b45; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px 6%; color: var(--ink); background: #fcfaf5; font: 16px/1.5 "Helvetica Neue", Arial, sans-serif; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  .lead { margin: 0 0 22px; color: #47576b; max-width: 62ch; }
  form { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px 18px; max-width: 980px; }
  label { display: block; font-size: 13px; font-weight: 600; }
  input, select, button { display: block; width: 100%; margin-top: 5px; padding: 10px; font: inherit; color: inherit; background: white; border: 1px solid #9aa4ad; border-radius: 3px; }
  fieldset { grid-column: 1 / -1; border: 1px solid var(--line); margin: 6px 0 0; padding: 12px 16px 16px; }
  legend { font-weight: 600; padding: 0 6px; }
  #szobak { margin: 0; padding-left: 18px; font-size: 14px; color: #47576b; }
  button { grid-column: 1 / -2; max-width: 320px; background: var(--ink); color: white; border: 0; font-weight: 600; cursor: pointer; padding: 13px; }
  button:disabled { opacity: .6; cursor: wait; }
  #eredmeny { margin-top: 18px; padding: 14px 16px; border-left: 4px solid var(--line); background: white; max-width: 980px; white-space: pre-wrap; }
  #eredmeny.ok { border-color: var(--ok); }
  #eredmeny.hiba { border-color: var(--clay); }
</style>
</head>
<body>
<h1>Foglalási teszt</h1>
<p><a href="index.html?teszt=<?= rawurlencode($kulcs) ?>">A valódi foglalási sáv kipróbálása a főoldalon ↓</a></p>
<p class="lead">A lap a DigitHotelbe ír. Csak 2027. április 1–30. közötti érkezésre és május 1-jei kijelentkezésig foglal, legfeljebb 14 éjszakára.</p>
<form id="foglalas" autocomplete="on">
  <label>Érkezés<input type="date" name="erkezes" min="2027-04-01" max="2027-04-30" required></label>
  <label>Távozás<input type="date" name="tavozas" min="2027-04-02" max="2027-05-01" required></label>
  <label>Felnőttek<input type="number" name="felnott" min="1" max="6" value="2" required></label>
  <label>Gyermekek<input type="number" name="gyerek" min="0" max="4" value="0" required></label>
  <label>Szoba<select name="kat_id" required><option value="">Először válassz dátumot</option></select></label>
  <ul id="szobak"></ul>
  <fieldset><legend>Vendég adatai</legend>
    <label>Név<input name="nev" required maxlength="80"></label>
    <label>E-mail<input type="email" name="email" required></label>
    <label>Telefon<input type="tel" name="telefon" required></label>
    <label>Ország<input name="orszag" value="HU" pattern="[A-Za-z]{2}" required></label>
    <label>Irányítószám<input name="iranyitoszam" pattern="[0-9]{4}" required></label>
    <label>Város<input name="varos" required></label>
    <label>Cím<input name="cim" required></label>
  </fieldset>
  <button type="submit">Tesztfoglalás rögzítése</button>
</form>
<div id="eredmeny" role="status" aria-live="polite" hidden></div>
<script>
(() => {
  const form = document.querySelector('#foglalas');
  const szobaSelect = form.elements.kat_id;
  const lista = document.querySelector('#szobak');
  const eredmeny = document.querySelector('#eredmeny');
  const kulcs = new URL(location.href).searchParams.get('kulcs');
  const forint = new Intl.NumberFormat('hu-HU');
  const hibak = {
    hibas_datum: 'Érvénytelen dátum.',
    teszt_idoszak: 'A tesztfoglalás csak 2027. áprilisra lehetséges.',
    tul_hosszu: 'Legfeljebb 14 éjszakára lehet foglalni.',
    hibas_letszam: 'Érvénytelen létszám.',
    hibas_szoba: 'Érvénytelen szobatípus.',
    hibas_email: 'Érvénytelen e-mail-cím.',
    hibas_telefon: 'Érvénytelen telefonszám.',
    hibas_cim: 'Érvénytelen cím.',
    hibas_mezo: 'Egy mező hiányzik vagy túl rövid.',
  };

  function kiir(szoveg, ok) {
    eredmeny.hidden = false;
    eredmeny.className = ok ? 'ok' : '';
    eredmeny.textContent = szoveg;
  }

  async function szabadSzobak() {
    const { erkezes, tavozas } = form.elements;
    lista.innerHTML = '';
    if (!erkezes.value || !tavozas.value || !erkezes.checkValidity() || !tavozas.checkValidity() || tavozas.value <= erkezes.value) {
      szobaSelect.innerHTML = '<option value="">Érvényes áprilisi dátumot válassz</option>';
      return;
    }
    szobaSelect.innerHTML = '<option value="">Betöltés…</option>';
    try {
      const r = await fetch(`api/elerhetoseg.php?datum1=${erkezes.value}&datum2=${tavozas.value}`);
      const d = await r.json();
      if (!r.ok) {
        szobaSelect.innerHTML = '<option value="">—</option>';
        lista.innerHTML = `<li>${(d.error || 'Nem sikerült lekérdezni.').replace(/[<>&]/g, '')}</li>`;
        return;
      }
      szobaSelect.innerHTML = d.rows.map(s => `<option value="${s.kat_id}">${s.nev} · ${forint.format(Number(s.teljes_ar))} Ft</option>`).join('') || '<option value="">Nincs szabad szoba</option>';
      lista.innerHTML = d.rows.map(s => `<li>${s.nev} (${s.kod}): ${s.szabad_szoba} szabad, teljes ár ${forint.format(Number(s.teljes_ar))} Ft</li>`).join('') || '<li>Erre az időszakra nincs szabad szoba.</li>';
    } catch {
      szobaSelect.innerHTML = '<option value="">—</option>';
      lista.innerHTML = '<li>Nem sikerült lekérdezni a szabad szobákat.</li>';
    }
  }

  form.addEventListener('change', szabadSzobak);
  szabadSzobak();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const adat = Object.fromEntries(new FormData(form));
    form.querySelector('button').disabled = true;
    kiir('Küldés a foglalási rendszerbe…');
    try {
      const r = await fetch('api/foglalas.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Nova-Kulcs': kulcs },
        body: JSON.stringify(adat),
      });
      const d = await r.json();
      if (r.ok && d.ok) {
        kiir(`Rögzítve: ${d.szoba}, ${d.ejszaka} éjszaka, ${forint.format(Number(d.ar))} Ft.\nA foglalási rendszer válasza: ${d.valasz}`, true);
      } else {
        kiir(`${d.error || 'Ismeretlen hiba.'}${hibak[d.error] ? '\n' + hibak[d.error] : ''}`, false);
      }
    } catch {
      kiir('Nem sikerült elérni a foglalási végpontot.', false);
    } finally {
      form.querySelector('button').disabled = false;
    }
  });

})();
</script>
</body>
</html>
