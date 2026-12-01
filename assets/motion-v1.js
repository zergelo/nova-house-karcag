(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const els = [...document.querySelectorAll('[data-nova-reveal]')];
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries, obs) => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRatio >= 0.18) {
        e.target.classList.add('is-visible');
        obs.unobserve(e.target);
      }
    }
  }, { threshold: [0.18] });
  els.forEach(el => { el.style.setProperty('--nova-delay', el.dataset.novaDelay || '0ms'); io.observe(el); });
})();
