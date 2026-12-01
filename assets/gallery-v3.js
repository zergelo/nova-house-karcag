(() => {
const viewer = document.querySelector('#viewer');
const preview = viewer.querySelector('img');
const caption = viewer.querySelector('figcaption');
const galleryLinks = [...document.querySelectorAll('.gallery-grid-rooms .photo')];
let index = 0;

function show(i) {
  index = (i + galleryLinks.length) % galleryLinks.length;
  const link = galleryLinks[index];
  preview.src = link.href;
  preview.alt = link.querySelector('img').alt;
  caption.textContent = preview.alt;
  viewer.querySelector('.lightbox-count').textContent = (index + 1) + ' / ' + galleryLinks.length;
}

function step(delta) {
  show(index + delta);
  // Warm the neighbouring image so flipping feels instant.
  const next = galleryLinks[(index + delta + galleryLinks.length) % galleryLinks.length];
  if (!document.querySelector(`link[rel="preload"][href="${next.href}"]`)) {
    const hint = document.createElement('link');
    hint.rel = 'preload';
    hint.as = 'image';
    hint.href = next.href;
    document.head.append(hint);
  }
}

for (const link of galleryLinks) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(galleryLinks.indexOf(link));
    viewer.showModal();
  });
}

viewer.querySelector('.lightbox-prev').addEventListener('click', () => step(-1));
viewer.querySelector('.lightbox-next').addEventListener('click', () => step(1));
viewer.querySelector('button[aria-label="Galéria bezárása"]').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') step(-1);
  if (event.key === 'ArrowRight') step(1);
});
// Swipe on touch screens.
let touchX = 0;
viewer.addEventListener('pointerdown', event => { touchX = event.clientX; });
viewer.addEventListener('pointerup', event => {
  const delta = event.clientX - touchX;
  if (Math.abs(delta) > 40) step(delta < 0 ? 1 : -1);
});
})();
