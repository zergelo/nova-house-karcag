(() => {
// Rotating guest quotes. Real Booking.com excerpts, 73 reviews at 8.1/10.
const deck = document.querySelector('.review-deck');
if (deck) {
  const cards = [...deck.querySelectorAll('.review-card')];
  const dots = [...document.querySelectorAll('.review-dots button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 0;
  let timer = 0;

  function show(next) {
    current = (next + cards.length) % cards.length;
    cards.forEach((card, i) => card.hidden = i !== current);
    dots.forEach((dot, i) => dot.setAttribute('aria-current', i === current));
  }

  function play() {
    if (reduced || timer) return;
    timer = setInterval(() => show(current + 1), 3000);
  }

  function pause() {
    clearInterval(timer);
    timer = 0;
  }

  deck.querySelector('.review-prev').addEventListener('click', () => { show(current - 1); });
  deck.querySelector('.review-next').addEventListener('click', () => { show(current + 1); });
  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));
  deck.addEventListener('pointerenter', pause);
  deck.addEventListener('pointerleave', play);
  deck.addEventListener('focusin', pause);
  deck.addEventListener('focusout', play);
  show(0);
  play();
}
})();
