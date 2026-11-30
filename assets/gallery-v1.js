const viewer = document.querySelector('#viewer');
const preview = viewer.querySelector('img');

for (const link of document.querySelectorAll('.photo')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    preview.src = link.href;
    preview.alt = link.querySelector('img').alt;
    viewer.querySelector('figcaption').textContent = preview.alt;
    viewer.showModal();
  });
}

viewer.querySelector('button').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
