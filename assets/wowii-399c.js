'use strict';

{
  const root = document.getElementById('g11-workbench');
  if (root) {
    const setOut = root.querySelector('[data-g11-set]');
    const verdictOut = root.querySelector('[data-g11-verdict]');
    const presetsWrap = root.querySelector('[data-g11-presets]');
    const presetButtons = [...root.querySelectorAll('[data-g11-preset]')];
    const nodes = [...root.querySelectorAll('[data-vertex]')];
    const edges = [...root.querySelectorAll('[data-edge]')];

    const PRESETS = {
      witness: [0, 1, 2, 3, 10],
      near: [1, 2, 3, 10],
      split: [3, 4, 10],
      clear: [],
    };

    const neighbors = Array.from({ length: 11 }, () => []);
    const edgePairs = edges.map(line => {
      const [u, v] = line.dataset.edge.split('-').map(Number);
      neighbors[u].push(v);
      neighbors[v].push(u);
      return { line, u, v };
    });

    const selected = new Set(PRESETS.witness);
    let focusedVertex = null;

    function sameSet(list) {
      return list.length === selected.size && list.every(v => selected.has(v));
    }

    function render() {
      const ordered = [...selected].sort((a, b) => a - b);
      const uncovered = [];

      for (const node of nodes) {
        const v = Number(node.dataset.vertex);
        const inD = selected.has(v);
        let count = 0;
        for (const u of neighbors[v]) if (selected.has(u)) count++;
        const state = inD ? 'selected' : (count >= 2 ? 'covered' : 'uncovered');
        if (state === 'uncovered') uncovered.push({ v, count });
        node.dataset.state = state;
        node.setAttribute('aria-pressed', String(inD));
        node.setAttribute(
          'aria-label',
          `Vertex ${v} (degree ${node.dataset.deg}, local independence ${node.dataset.alpha}): ` +
            (inD ? 'selected in D' : `${count} of 2 required neighbors in D`)
        );
        const badge = node.querySelector('[data-g11-count]');
        if (badge) badge.textContent = inD ? 'in D' : (count >= 2 ? `${count} in D` : `${count} of 2`);
      }

      for (const { line, u, v } of edgePairs) {
        const active = selected.has(u) !== selected.has(v);
        const focus = focusedVertex !== null && (u === focusedVertex || v === focusedVertex);
        if (active) line.dataset.active = 'true';
        else delete line.dataset.active;
        if (focus) line.dataset.focus = 'true';
        else delete line.dataset.focus;
      }

      setOut.textContent = `D = {${ordered.join(', ')}} \u00b7 |D| = ${ordered.length}`;
      if (uncovered.length === 0) {
        verdictOut.dataset.valid = 'true';
        verdictOut.textContent = ordered.length === 5
          ? 'Valid 2-dominating set (exceeds 14/3; meets WP + |M| = 5)'
          : `Valid 2-dominating set (|D| = ${ordered.length}; minimum on G11 is 5)`;
      } else {
        verdictOut.dataset.valid = 'false';
        if (uncovered.length === 1) {
          const { v, count } = uncovered[0];
          verdictOut.textContent = `Not 2-dominating \u2014 vertex ${v} has ${count}/2 neighbors in D`;
        } else {
          const sample = uncovered.slice(0, 3).map(item => item.v).join(', ');
          const more = uncovered.length > 3 ? ', ...' : '';
          verdictOut.textContent = `Not 2-dominating \u2014 ${uncovered.length} vertices short (${sample}${more})`;
        }
      }

      for (const button of presetButtons) {
        const match = PRESETS[button.dataset.g11Preset];
        button.setAttribute('aria-pressed', String(Boolean(match && sameSet(match))));
      }
    }

    function toggleVertex(v) {
      if (selected.has(v)) selected.delete(v);
      else selected.add(v);
      render();
    }

    for (const node of nodes) {
      const v = Number(node.dataset.vertex);
      node.addEventListener('click', () => toggleVertex(v));
      node.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggleVertex(v);
        }
      });
      node.addEventListener('pointerenter', () => { focusedVertex = v; render(); });
      node.addEventListener('pointerleave', () => { if (focusedVertex === v) { focusedVertex = null; render(); } });
      node.addEventListener('focus', () => { focusedVertex = v; render(); });
      node.addEventListener('blur', () => { if (focusedVertex === v) { focusedVertex = null; render(); } });
    }

    for (const button of presetButtons) {
      button.addEventListener('click', () => {
        const next = PRESETS[button.dataset.g11Preset];
        if (!next) return;
        selected.clear();
        for (const v of next) selected.add(v);
        render();
      });
    }

    if (presetsWrap) presetsWrap.hidden = false;
    render();
  }
}
