(() => {
  const deck = document.querySelector('.review-deck');
  if (!deck) return;
  const cards = [...deck.querySelectorAll('.review-card')];
  const dots = [...document.querySelectorAll('.review-dots button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 0, timer = 0, running = false;

  function show(next, dir = 1) {
    const target = (next + cards.length) % cards.length;
    if (target === current) return;
    const from = cards[current], to = cards[target];
    if (from !== to) { from.hidden = true; from.classList.remove('active','enter-from-right','enter-from-left'); }
    to.hidden = false;
    if (reduced) { to.classList.add('active'); to.classList.remove('enter-from-right','enter-from-left'); }
    else {
      const entryClass = dir > 0 ? 'enter-from-right' : 'enter-from-left';
      to.classList.remove('active','enter-from-right','enter-from-left');
      void to.offsetWidth; // restart transition
      to.classList.add(entryClass);
      requestAnimationFrame(() => to.classList.remove(entryClass) || to.classList.add('active'));
    }
    current = target;
    dots.forEach((dot, i) => dot.setAttribute('aria-current', i === target));
  }
  function play() { if (reduced || running) return; running = true; timer = setInterval(() => show(current + 1, 1), 4000); }
  function pause() { clearInterval(timer); running = false; }
  function step(dir) { pause(); show(current + dir, dir); play(); }

  deck.querySelector('.review-prev')?.addEventListener('click', () => step(-1));
  deck.querySelector('.review-next')?.addEventListener('click', () => step(1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i, i > current ? 1 : -1)));
  deck.addEventListener('pointerenter', pause);
  deck.addEventListener('pointerleave', play);
  deck.addEventListener('focusin', pause);
  deck.addEventListener('focusout', play);
  cards[0].classList.add('active'); dots[0].setAttribute('aria-current', true);
  play();
})();
