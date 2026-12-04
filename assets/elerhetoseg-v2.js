(() => {
  const form = document.querySelector('#enquiry');
  const panel = document.querySelector('#elerhetoseg');
  if (!form || !panel) return;
  const { arrival, departure, guests } = form.elements;

  const forint = new Intl.NumberFormat('hu-HU');

  function render(rows, nights) {
    if (!rows.length) {
      panel.innerHTML = '<p class="availability-empty"><strong>Erre az időszakra nincs szabad szobánk.</strong><br>Próbáljatok másik dátumot választani, vagy írjatok nekünk, és segítünk.</p>';
      panel.setAttribute('role', 'alert');
      return;
    }
    panel.removeAttribute('role');
    const items = rows.map(row => `
      <li>
        <span class="availability-name">${row.nev} <small>· ${row.szabad_szoba} szabad</small></span>
        <span class="availability-price">${forint.format(Number(row.teljes_ar))} Ft<small> / ${nights} éjszaka</small></span>
        <button type="button" class="room-book" data-kat="${String(row.kat_id).replace(/[^0-9]/g, '')}" data-name="${String(row.nev).replace(/[<>&"]/g, '')}" data-price="${Number(row.teljes_ar) || 0}" hidden>Foglalás</button>
      </li>`).join('');
    panel.innerHTML = `<p class="availability-title">Szabad szobák ebben az időszakban</p><ul>${items}</ul>
      <p class="availability-note">Az árak a teljes tartózkodásra értendők, a foglalási rendszer jelenlegi kínálata szerint.</p>`;
    // A foglalási folyamat itt csatlakozik a friss listához.
    panel.dispatchEvent(new CustomEvent('nova:elerhetoseg', { detail: { rows, nights } }));
  }

  async function load() {
    if (!arrival.value || !departure.value || !form.checkValidity()) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    const nights = Math.round((new Date(departure.value) - new Date(arrival.value)) / 86400000);
    panel.hidden = false;
    panel.innerHTML = '<p class="availability-title">Szabad szobák betöltése…</p>';
    try {
      const response = await fetch(`api/elerhetoseg.php?datum1=${arrival.value}&datum2=${departure.value}`);
      const data = await response.json();
      if (!response.ok) {
        const msg = data.error || 'Az elérhetőség most nem tudta betölteni. Írjatok nekünk a dátumokkal.';
        panel.innerHTML = `<p class="availability-empty"><strong>${msg}</strong></p>`;
        return;
      }
      render(data.rows, nights);
    } catch {
      panel.innerHTML = '<p class="availability-empty"><strong>Az elérhetőség most nem tudta betölteni.</strong><br>Írjatok nekünk a dátumokkal, és megmondjuk, mi szabad.</p>';
    }
  }

  let timer = 0;
  function schedule() { clearTimeout(timer); timer = setTimeout(load, 350); }
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  // Visszatéréskor a már kiválasztott dátumokhoz azonnal mutassuk az árakat.
  if (arrival.value && departure.value) load();
})();
