'use strict';

const filters = document.querySelector('.tools-filters');
const filterButtons = filters.querySelectorAll('[data-tool-filter]');
const entries = document.querySelectorAll('[data-tool-type]');
const announcement = document.querySelector('[data-tools-announcement]');

for (const button of filterButtons) {
  button.addEventListener('click', () => {
    for (const filter of filterButtons) {
      filter.setAttribute('aria-pressed', String(filter === button));
    }
    const type = button.dataset.toolFilter;
    let count = 0;
    for (const entry of entries) {
      entry.hidden = type !== 'all' && entry.dataset.toolType !== type;
      if (!entry.hidden) count++;
    }
    announcement.textContent = `${count} ${count === 1 ? 'tool' : 'tools'} shown`;
  });
}
filters.hidden = false;

for (const entry of entries) {
  const button = entry.querySelector('[data-copy-install]');
  if (!button) continue;
  const prompt = entry.querySelector('.tool-prompt');
  let reset;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(prompt.textContent);
      prompt.hidden = true;
      button.textContent = 'Copied';
      announcement.textContent = 'Install prompt copied';
      reset = setTimeout(() => { button.textContent = 'Copy install prompt'; }, 1800);
    } catch {
      button.textContent = 'Copy install prompt';
      prompt.hidden = false;
      announcement.textContent = 'Select and copy the install prompt below';
    }
  });
  button.hidden = false;
}
