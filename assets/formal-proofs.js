'use strict';

(function () {
  const catalog = document.querySelector('.proofs-catalog');
  if (!catalog) return;

  const toolbar = catalog.querySelector('[data-proofs-toolbar]');
  const jumpSelect = catalog.querySelector('[data-proofs-jump]');
  const countOut = catalog.querySelector('[data-proofs-count]');
  const expandBtn = catalog.querySelector('[data-proofs-expand]');
  const filtersGroup = catalog.querySelector('.proofs-filters');
  const filterButtons = Array.from(catalog.querySelectorAll('[data-proof-filter]'));
  const entries = Array.from(catalog.querySelectorAll('.proof-entry'));
  const announcement = catalog.querySelector('[data-proofs-announcement]');
  const total = entries.length;
  let activeFilter = 'all';

  function visibleEntries() {
    return entries.filter(entry => !entry.hidden);
  }

  function drawerOf(entry) {
    return entry.querySelector(':scope > .proof-entry-drawer');
  }

  function syncExpandButton() {
    if (!expandBtn) return;
    const vis = visibleEntries();
    const allOpen = vis.length > 0 && vis.every(entry => {
      const d = drawerOf(entry);
      return d && d.open;
    });
    expandBtn.setAttribute('aria-expanded', String(allOpen));
    expandBtn.textContent = allOpen ? 'Collapse all' : 'Expand all';
  }

  function updateCount(announce) {
    const shown = visibleEntries().length;
    if (countOut) {
      countOut.textContent = activeFilter === 'all'
        ? `${total} ${total === 1 ? 'result' : 'results'}`
        : `${shown} of ${total} shown`;
    }
    if (announce && announcement) {
      announcement.textContent = `${shown} ${shown === 1 ? 'proof' : 'proofs'} shown`;
    }
  }

  function applyFilter(filterValue, announce) {
    activeFilter = filterValue;
    for (const btn of filterButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.proofFilter === filterValue));
    }
    for (const entry of entries) {
      const match = filterValue === 'all'
        || (filterValue === 'registered' ? entry.dataset.proofRegistered === 'true' : entry.dataset.proofArea === filterValue);
      entry.hidden = !match;
    }
    if (jumpSelect && jumpSelect.value) {
      const selectedEntry = document.getElementById(jumpSelect.value);
      if (selectedEntry && selectedEntry.hidden) jumpSelect.value = '';
    }
    updateCount(announce);
    syncExpandButton();
  }

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      applyFilter(btn.dataset.proofFilter, true);
    });
  }

  if (filtersGroup) {
    filtersGroup.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      const idx = filterButtons.indexOf(document.activeElement);
      if (idx === -1) return;
      ev.preventDefault();
      const next = filterButtons[(idx + (ev.key === 'ArrowRight' ? 1 : filterButtons.length - 1)) % filterButtons.length];
      next.focus();
      applyFilter(next.dataset.proofFilter, true);
    });
  }

  if (expandBtn) {
    expandBtn.addEventListener('click', () => {
      const vis = visibleEntries();
      const shouldOpen = !vis.every(entry => {
        const d = drawerOf(entry);
        return d && d.open;
      });
      for (const entry of vis) {
        const d = drawerOf(entry);
        if (d) d.open = shouldOpen;
      }
      syncExpandButton();
      if (announcement) {
        announcement.textContent = shouldOpen
          ? `Expanded ${vis.length} ${vis.length === 1 ? 'proof' : 'proofs'}`
          : `Collapsed ${vis.length} ${vis.length === 1 ? 'proof' : 'proofs'}`; 
      }
    });
  }

  for (const entry of entries) {
    const d = drawerOf(entry);
    if (d) d.addEventListener('toggle', syncExpandButton);
  }

  function focusAndOpenEntry(slug, shouldScroll, updateHash) {
    if (!slug) return;
    const entry = document.getElementById(slug);
    if (!entry || !entry.classList.contains('proof-entry')) return;
    if (entry.hidden) applyFilter('all', false);
    const d = drawerOf(entry);
    if (d && !d.open) d.open = true;
    syncExpandButton();
    if (jumpSelect) jumpSelect.value = slug;
    if (updateHash && window.location.hash !== '#' + slug) {
      history.replaceState(null, '', '#' + encodeURIComponent(slug));
    }
    if (shouldScroll) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      entry.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      const focusTarget = d ? d.querySelector(':scope > summary') : entry.querySelector('a.proof-title-link');
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    }
  }

  if (jumpSelect) {
    jumpSelect.addEventListener('change', () => {
      if (!jumpSelect.value) return;
      focusAndOpenEntry(jumpSelect.value, true, true);
    });
  }

  function handleHash(shouldScroll) {
    const raw = window.location.hash ? decodeURIComponent(window.location.hash.slice(1)) : '';
    if (!raw) return;
    focusAndOpenEntry(raw, shouldScroll, false);
  }

  window.addEventListener('hashchange', () => handleHash(true));

  if (toolbar) toolbar.hidden = false;
  updateCount(false);
  syncExpandButton();
  handleHash(false);
})();
