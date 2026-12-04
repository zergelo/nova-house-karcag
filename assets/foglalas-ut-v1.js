// Foglalási folyamat a foglalási sávban. Csak tesztüzemmódban aktív (index.html?teszt=<kulcs>).
(() => {
  const KULCS_MEZO = 'nova-teszt-kulcs';
  const TESZT_KEZDET = '2027-04-01';
  const TESZT_VEG = '2027-05-01';
  try {
    const urlKulcs = new URL(location.href).searchParams.get('teszt');
    if (urlKulcs) sessionStorage.setItem(KULCS_MEZO, urlKulcs);
  } catch { /* Munkamenet-tárolás nélkül a folyamat nem indul el. */ }

  let kulcs = '';
  try { kulcs = sessionStorage.getItem(KULCS_MEZO) || ''; } catch { /* üres marad */ }
  const panel = document.querySelector('#elerhetoseg');
  const form = document.querySelector('#enquiry');
  if (!kulcs || !panel || !form) return;

  const { arrival, departure, guests } = form.elements;
  const forint = new Intl.NumberFormat('hu-HU');
  const napDatum = new Intl.DateTimeFormat('hu-HU', { month: 'short', day: 'numeric' });
  const evNapDatum = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
  const valasztott = { kat: '', nev: '', ar: 0, ejszaka: 0 };
  const hibak = {
    hibas_datum: 'Ellenőrizzétek a dátumokat.',
    teszt_idoszak: 'A tesztüzemben csak 2027. áprilisra lehet foglalni.',
    tul_hosszu: 'Legfeljebb 14 éjszakára lehet foglalni.',
    hibas_letszam: 'A létszám nem megfelelő.',
    hibas_szoba: 'Ez a szoba már nem választható. Válasszatok másikat.',
    hibas_email: 'Nem jó az e-mail-cím.',
    hibas_telefon: 'Nem jó a telefonszám.',
    hibas_cim: 'Nem jó a cím.',
    hibas_mezo: 'Egy mező hiányzik. Nézzétek át a képernyőt.',
  };

  document.body.dataset.foglalasTeszt = '';
  const hint = document.querySelector('.booking-strip .hint');
  if (hint) {
    hint.textContent = 'Válasszátok dátumot, és a szobák mellett megjelenik az ár. A Foglalás gombbal azonnal lefoglalhatjátok.';
  }

  const lap = document.createElement('dialog');
  lap.className = 'foglalas-lap';
  lap.id = 'foglalas-lap';
  lap.setAttribute('aria-labelledby', 'foglalas-cim');
  lap.innerHTML = `
    <ol class="fog-lepesek" aria-label="Foglalás lépései">
      <li data-lepes="1">Szoba</li><li data-lepes="2">Adatok</li><li data-lepes="3">Kész</li>
    </ol>
    <section class="fog-tartalom" data-lepes="2">
      <button type="button" class="fog-bezar" aria-label="Bezárás">×</button>
      <h2 id="foglalas-cim">Ki érkezik?</h2>
      <p class="fog-osszegno"></p>
      <form id="foglalas-form" novalidate>
        <div class="fog-letszam">
          <label>Felnőttek<select name="felnott">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">${n}</option>`).join('')}</select></label>
          <label>Gyermekek<select name="gyerek">${[0, 1, 2, 3, 4].map(n => `<option value="${n}">${n}</option>`).join('')}</select></label>
        </div>
        <label>Név<input name="nev" autocomplete="name" required maxlength="80"></label>
        <div class="fog-ketmezo">
          <label>E-mail<input type="email" name="email" autocomplete="email" required></label>
          <label>Telefon<input type="tel" name="telefon" autocomplete="tel" required></label>
        </div>
        <div class="fog-ketmezo">
          <label>Irányítószám<input name="iranyitoszam" inputmode="numeric" pattern="[0-9]{4}" autocomplete="postal-code" required></label>
          <label>Város<input name="varos" autocomplete="address-level2" required></label>
        </div>
        <label>Cím<input name="cim" autocomplete="street-address" required></label>
        <input type="hidden" name="orszag" value="HU">
        <label class="fog-jogos"><input type="checkbox" required> A foglalás közvetlenül a Nova House rendszerébe kerül.</label>
        <p class="fog-hiba" role="alert" hidden></p>
      </form>
    </section>
    <section class="fog-tartalom fog-kesz" data-lepes="3" hidden>
      <p class="fog-kesz-jel" aria-hidden="true">✓</p>
      <h2>Foglalás rögzítve</h2>
      <p class="fog-osszegno"></p>
      <p class="fog-kesz-szoveg"></p>
      <button type="button" class="fog-gomb fog-kesz-gomb">Bezárás</button>
    </section>
    <footer class="fog-lablec" data-lepes="2">
      <p><small>Végösszeg</small><strong class="fog-ar"></strong></p>
      <button type="submit" form="foglalas-form" class="fog-gomb fog-kuldes">Foglalás véglegesítése</button>
    </footer>`;
  document.body.append(lap);

  const fogForm = lap.querySelector('#foglalas-form');
  const hibaMezo = lap.querySelector('.fog-hiba');
  const kuldesGomb = lap.querySelector('.fog-kuldes');

  function idoszak() {
    return `${napDatum.format(new Date(arrival.value + 'T12:00:00'))} – ${evNapDatum.format(new Date(departure.value + 'T12:00:00'))}`;
  }

  function osszegnoSzoveg() {
    return `${valasztott.nev} · ${idoszak()} · ${valasztott.ejszaka} éjszaka`;
  }

  function lepes(szam) {
    for (const elem of lap.querySelectorAll('li[data-lepes]')) {
      elem.classList.toggle('aktiv', Number(elem.dataset.lepes) === szam);
      elem.classList.toggle('kesz', Number(elem.dataset.lepes) < szam);
    }
    lap.querySelector('.fog-tartalom[data-lepes="2"]').hidden = szam !== 2;
    lap.querySelector('.fog-tartalom[data-lepes="3"]').hidden = szam !== 3;
    lap.querySelector('.fog-lablec').hidden = szam !== 2;
  }

  function nyit(gomb) {
    valasztott.kat = gomb.dataset.kat;
    valasztott.nev = gomb.dataset.name;
    valasztott.ar = Number(gomb.dataset.price) || 0;
    valasztott.ejszaka = Math.round((new Date(departure.value) - new Date(arrival.value)) / 86400000);
    fogForm.elements.felnott.value = String(Math.min(6, Math.max(1, Number(guests.value) || 2)));
    fogForm.elements.gyerek.value = '0';
    hibaMezo.hidden = true;
    for (const elem of lap.querySelectorAll('.fog-osszegno')) elem.textContent = osszegnoSzoveg();
    lap.querySelector('.fog-ar').textContent = `${forint.format(valasztott.ar)} Ft`;
    lepes(2);
    lap.showModal();
  }

  function hibaUzenet(szoveg) {
    hibaMezo.textContent = szoveg;
    hibaMezo.hidden = false;
  }

  panel.addEventListener('click', event => {
    const gomb = event.target.closest('.room-book');
    if (gomb && !gomb.disabled) nyit(gomb);
  });

  // Amint megjelenik a szobalista, a gombok is bekapcsolnak.
  panel.addEventListener('nova:elerhetoseg', () => {
    const tesztIdoszak = arrival.value >= TESZT_KEZDET && departure.value <= TESZT_VEG;
    for (const gomb of panel.querySelectorAll('.room-book')) {
      gomb.hidden = false;
      gomb.disabled = !tesztIdoszak;
    }
    if (!tesztIdoszak) {
      const megy = document.createElement('p');
      megy.className = 'availability-note fog-teszt-megjegyzes';
      megy.textContent = 'A tesztüzemben csak 2027. áprilisra lehet foglalni.';
      panel.append(megy);
    }
  });

  fogForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!fogForm.reportValidity()) return;
    const adat = Object.fromEntries(new FormData(fogForm));
    kuldesGomb.disabled = true;
    kuldesGomb.textContent = 'Küldés…';
    hibaMezo.hidden = true;
    try {
      const r = await fetch('api/foglalas.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Nova-Kulcs': kulcs },
        body: JSON.stringify({
          erkezes: arrival.value,
          tavozas: departure.value,
          kat_id: valasztott.kat,
          felnott: adat.felnott,
          gyerek: adat.gyerek,
          nev: adat.nev, email: adat.email, telefon: adat.telefon,
          orszag: adat.orszag, iranyitoszam: adat.iranyitoszam, varos: adat.varos, cim: adat.cim,
        }),
      });
      const d = await r.json();
      if (r.ok && d.ok) {
        valasztott.ar = Number(d.ar) || valasztott.ar;
        lap.querySelector('.fog-kesz-szoveg').textContent = `${d.szoba}, ${forint.format(valasztott.ar)} Ft. A foglalás rögzítve. Kérdés esetén hívjátok a +36 20 253 5373-as számot.`;
        lepes(3);
        form.dispatchEvent(new Event('input'));
        return;
      }
      hibaUzenet(hibak[d.error] || d.error || 'A foglalást nem sikerült rögzíteni.');
    } catch {
      hibaUzenet('Nem sikerült elérni a foglalási rendszert. Ellenőrizzétek a kapcsolatot.');
    } finally {
      kuldesGomb.disabled = false;
      kuldesGomb.textContent = 'Foglalás véglegesítése';
    }
  });

  lap.querySelector('.fog-bezar').addEventListener('click', () => lap.close());
  lap.querySelector('.fog-kesz-gomb').addEventListener('click', () => lap.close());
  lap.addEventListener('click', event => {
    if (event.target === lap) lap.close();
  });
})();
