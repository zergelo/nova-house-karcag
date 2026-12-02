// Compact month availability calendar fed by the DigitHotel daily API.
(() => {
  const wrap = document.querySelector('#naptar-wrap');
  const root = document.querySelector('#naptar');
  const form = document.querySelector('#enquiry');
  if (!root || !form || !wrap) return;
  const { arrival, departure } = form.elements;
  const monthLabel = root.querySelector('.naptar-month');
  const prevBtn = root.querySelector('.naptar-prev');
  const nextBtn = root.querySelector('.naptar-next');
  const grid = root.querySelector('.naptar-grid');
  const weekdays = ['H', 'K', 'Sz', 'Cs', 'P', 'Sz', 'V'];
  let view = new Date();
  view.setDate(1);
  let counts = new Map();
  let pendingArrival = arrival.value || null;

  const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const stateFor = isoDate => counts.get(isoDate);

  function renderGrid() {
    grid.innerHTML = '';
    for (const day of weekdays) {
      const cell = document.createElement('span');
      cell.className = 'naptar-dow';
      cell.textContent = day;
      grid.append(cell);
    }
    const first = new Date(view); const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday-first offset
    monthLabel.textContent = new Date(view.getFullYear(), view.getMonth(), 1)
      .toLocaleDateString('hu-HU', { month: 'long', year: 'numeric' });
    for (let i = 0; i < lead; i++) grid.append(document.createElement('span'));
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(view.getFullYear(), view.getMonth(), day);
      const isoDate = iso(date);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'naptar-day';
      cell.dataset.date = isoDate;
      const count = stateFor(isoDate);
      const past = date < today;
      cell.disabled = past || count === 0;
      const free = count ?? '';
      if (past) cell.classList.add('past');
      else if (count === 0) { cell.classList.add('full'); cell.title = 'Foglalt'; }
      else if (count !== undefined && count <= 2) { cell.classList.add('limited'); cell.title = `${count} szabad szoba`; }
      else if (count !== undefined) { cell.classList.add('free'); cell.title = `${count} szabad szoba`; }
      else cell.classList.add('unknown');
      cell.innerHTML = `<b>${day}</b>${count !== undefined && count > 0 ? `<i>${count}</i>` : ''}`;
      const arr = arrival.value, dep = departure.value;
      if (isoDate === arr) cell.classList.add('is-arrival');
      else if (arr && dep && isoDate > arr && isoDate < dep) cell.classList.add('in-range');
      else if (isoDate === dep) cell.classList.add('is-departure');
      if (date.getTime() === today.getTime()) cell.classList.add('today');
      grid.append(cell);
    }
  }

  async function loadMonth() {
    const y = view.getFullYear(), m = view.getMonth();
    const from = iso(new Date(y, m, 1));
    const to = iso(new Date(y, m + 1, 0));
    const start = iso(today) > from ? iso(today) : from;
    grid.classList.add('loading');
    try {
      const r = await fetch(`api/elerhetoseg.php?datum1=${start}&datum2=${to}&mod=napi`);
      const data = await r.json();
      counts = new Map((data.rows || []).map(row => [row.datum, row.szabad_szoba]));
    } catch { counts = new Map(); }
    grid.classList.remove('loading');
    renderGrid();
  }

  function syncForm(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    try {
      if (!pendingArrival || (arrival.value && departure.value) || isoDate <= (pendingArrival || '')) {
        pendingArrival = isoDate;
        arrival.value = isoDate;
        departure.value = '';
      } else {
        departure.value = isoDate;
        pendingArrival = null;
      }
    } catch { /* A böngésző elutasíthatja az érvénytelen tartományt; a mezők maradnak. */ }
    form.dispatchEvent(new Event('input', { bubbles: true }));
  }

  grid.addEventListener('click', e => {
    const day = e.target.closest('.naptar-day');
    if (!day || day.disabled) return;
    syncForm(day.dataset.date);
    renderGrid();
  });

  prevBtn.addEventListener('click', () => { view.setMonth(view.getMonth() - 1); loadMonth(); });
  nextBtn.addEventListener('click', () => { view.setMonth(view.getMonth() + 1); loadMonth(); });
  form.addEventListener('input', renderGrid);

  const now = new Date(); now.setDate(1);
  view = new Date(now.getFullYear(), now.getMonth(), 1);
  let loaded = false;
  wrap.addEventListener('toggle', () => {
    if (wrap.open && !loaded) { loaded = true; loadMonth(); }
    else if (wrap.open) renderGrid();
  });
})();
