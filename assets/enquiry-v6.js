const form = document.querySelector('#enquiry');
const { arrival, departure, guests } = form.elements;
const letter = document.querySelector('#letter');
const dateField = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

function updateDates() {
  arrival.min = dateField(new Date());
  const firstNight = new Date((arrival.value || arrival.min) + 'T12:00:00');
  firstNight.setDate(firstNight.getDate() + 1);
  departure.min = dateField(firstNight);
  letter.hidden = true;
}

form.hidden = false;
updateDates();
form.addEventListener('input', updateDates);
form.addEventListener('submit', event => {
  event.preventDefault();
  updateDates();
  if (!form.reportValidity()) return;
  const details = arrival.value + ' – ' + departure.value + ', ' + guests.value + ' fő';
  const body = 'Kedves Nova House!\n\nErre az időpontra keresek szobát:\n' + details + '\nVan még szabad szobájuk? Kérem, írják meg, mennyibe kerülne a szállás, és hogyan tudok foglalni.\n\nKöszönöm!';
  const mail = document.querySelector('#mail');
  mail.href = 'mailto:eurokarcag2@gmail.com?subject=' + encodeURIComponent('Nova House – szállásajánlat – ' + details) + '&body=' + encodeURIComponent(body);
  document.querySelector('#summary').textContent = details + ' · Címzett: eurokarcag2@gmail.com';
  letter.hidden = false;
  mail.focus();
});

// Keep this tab's dates when guests return from the local guide.
function rememberVisit() {
  try {
    sessionStorage.setItem('furdo-visit', JSON.stringify([arrival.value, departure.value, guests.value]));
  } catch { /* The form also works without browser storage. */ }
}

try {
  const saved = JSON.parse(sessionStorage.getItem('furdo-visit'));
  if (Array.isArray(saved)) {
    if (saved[0] >= arrival.min) arrival.value = saved[0];
    updateDates();
    if (arrival.value && saved[1] >= departure.min) departure.value = saved[1];
    if ([...guests.options].some(option => option.value === saved[2])) guests.value = saved[2];
  }
} catch { /* Ignore unavailable storage or a previous format. */ }

form.addEventListener('input', rememberVisit);
for (const link of document.querySelectorAll('[data-guests]')) {
  link.addEventListener('click', () => {
    guests.value = link.dataset.guests;
    updateDates();
    rememberVisit();
  });
}

function enableDirectBooking(config) {
  if (!config?.guestUrl) return;
  let url;
  try {
    url = new URL(config.guestUrl);
  } catch {
    return;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return;

  const direct = document.querySelector('#direct-booking');
  direct.href = url.href;
  direct.hidden = false;
  for (const link of document.querySelectorAll('.nav-cta, .window-copy .dark-button')) {
    link.textContent = 'Szabad szobák ↗';
  }

  const fields = [arrival, departure, guests].filter(field => config.parameters?.[field.name]);
  if (fields.length === 0) return;

  // Leave ordinary email enquiries available even with the booking engine enabled.
  form.after(direct);
  function updateBookingLink() {
    const destination = new URL(url);
    for (const field of fields) {
      if (field.value && field.validity.valid) {
        destination.searchParams.set(config.parameters[field.name], field.value);
      }
    }
    direct.href = destination.href;
  }
  updateBookingLink();
  form.addEventListener('input', updateBookingLink);
  for (const link of document.querySelectorAll('[data-guests]')) {
    link.addEventListener('click', updateBookingLink);
  }
  direct.addEventListener('click', event => {
    updateDates();
    for (const field of fields) {
      if (!field.reportValidity()) {
        event.preventDefault();
        return;
      }
    }
    updateBookingLink();
    rememberVisit();
  });
}
enableDirectBooking(window.panzioBooking);
