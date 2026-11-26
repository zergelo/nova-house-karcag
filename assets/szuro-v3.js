const filters = document.querySelector('#filters');
const regions = document.querySelectorAll('.region');

function showPrograms() {
  const { terseg, ido, szempont } = filters.elements;
  let total = 0;
  for (const region of regions) {
    const matchesArea = !terseg.value || terseg.value === region.dataset.area;
    let visible = 0;
    for (const program of region.querySelectorAll('.activity')) {
      const fitsTime = !ido.value || Number(program.dataset.time) <= Number(ido.value);
      const fitsInterest = !szempont.value || program.dataset.tags.split(' ').includes(szempont.value);
      program.hidden = !(matchesArea && fitsTime && fitsInterest);
      if (!program.hidden) visible++;
    }
    region.hidden = visible === 0;
    total += visible;
  }
  document.querySelector('#count').textContent = total
    ? total + ' program'
    : 'Így nincs találat. Próbáljatok másik helyszínt, vagy töröljétek a szűrőket.';
}

function loadFilters() {
  const params = new URL(location.href).searchParams;
  for (const field of filters.querySelectorAll('select')) {
    const value = params.get(field.name);
    field.value = Array.from(field.options).some(option => option.value === value) ? value : '';
  }
  showPrograms();
}

function saveFilters() {
  const url = new URL(location.href);
  for (const field of filters.querySelectorAll('select')) {
    if (field.value) url.searchParams.set(field.name, field.value);
    else url.searchParams.delete(field.name);
  }
  history.replaceState(null, '', url);
  showPrograms();
}

filters.addEventListener('change', saveFilters);
filters.addEventListener('reset', () => setTimeout(saveFilters, 0));
window.addEventListener('popstate', loadFilters);
filters.hidden = false;
loadFilters();

function openLinkedProgram() {
  const program = document.getElementById(location.hash.slice(1));
  if (program?.matches('.activity') && !program.hidden) program.open = true;
}
openLinkedProgram();
window.addEventListener('hashchange', openLinkedProgram);
