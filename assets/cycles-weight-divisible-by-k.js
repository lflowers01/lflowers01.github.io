(function () {
  const root = document.getElementById('cw-workbench');
  if (!root) return;

  const PRESETS = {
    k5: {
      name: 'K<sub>5</sub> (10 edges, min degree 4)',
      plainName: 'Complete graph K5',
      n: 5,
      pts: [[140, 36], [224, 97], [192, 196], [88, 196], [56, 97]],
      edges: [
        [0, 1, 1, 0.5], [0, 2, 1, 0.5], [0, 3, 1, 0.5], [0, 4, 0, 0.5],
        [1, 2, 1, 0.5], [1, 3, 1, 0.5], [1, 4, 0, 0.5],
        [2, 3, 2, 0.5], [2, 4, 1, 0.5], [3, 4, 1, 0.5]
      ],
      missing: [],
      roots: [],
      m0Text: 'min deg = 4 (m = 0)',
      censusBadge: '0 / 59,049 avoid 0 mod 3',
      thm: 'exists_cycle_weight_dvd_three',
      note: 'Starting from a zero-cycle-free &Zopf;/3&Zopf; weighting of 9-edge K<sub>5</sub> &minus; e, restoring edge (0, 1) to form K<sub>5</sub> (&delta; = 4) forces a 0 (mod 3) simple cycle for every w(0, 1) &isin; {0, 1, 2}: w = 0 closes (0, 1, 4), w = 1 closes (0, 1, 2), and w = 2 closes (0, 1, 2, 3).'
    },
    k5e: {
      name: 'K<sub>5</sub> - e (9 edges, min degree 3)',
      plainName: 'Graph K5 minus edge (0, 1)',
      n: 5,
      pts: [[140, 36], [224, 97], [192, 196], [88, 196], [56, 97]],
      edges: [
        [0, 2, 1, 0.5], [0, 3, 1, 0.5], [0, 4, 0, 0.5],
        [1, 2, 1, 0.5], [1, 3, 1, 0.5], [1, 4, 0, 0.5],
        [2, 3, 2, 0.5], [2, 4, 1, 0.5], [3, 4, 1, 0.5]
      ],
      missing: [[0, 1]],
      roots: [0, 1],
      m0Text: 'min deg = 3 at {0, 1}',
      censusBadge: '24 / 19,683 avoid 0 mod 3',
      thm: 'k5MinusEdge_sharpness',
      note: 'Deleting edge (0, 1) drops minimum degree from 4 to 3 (isomorphic to K<sub>2</sub> &or; K<sub>1,2</sub>). Under these pure &Zopf;/3&Zopf; edge weights, all 22 simple cycles have weight 1 or 2 (mod 3); click any edge pill to perturb a weight and watch a 0 (mod 3) cycle appear.'
    },
    chat: {
      name: 'Escaping core C^ = K<sub>4</sub> - e (5 edges)',
      plainName: 'Diamond core C^ = K4 minus e',
      n: 4,
      pts: [[64, 120], [216, 120], [140, 42], [140, 198]],
      edges: [
        [0, 2, 1, 0.5], [0, 3, 1, 0.5], [1, 2, 1, 0.5], [1, 3, 1, 0.5], [2, 3, 2, 0.5]
      ],
      missing: [[0, 1]],
      roots: [0, 1],
      m0Text: 'm0 = (2, 2, 1, 1)',
      censusBadge: '72 / 243 zero-free (2 esc.)',
      thm: 'CyclesMod3/CoreClosureK3.lean',
      note: 'On diamond C^ = K<sub>4</sub> &minus; e, all 3 simple cycles ((0, 2, 3), (1, 2, 3), and (0, 2, 1, 3)) sum to 1 (mod 3). Degree-2 tips 0 and 1 carry deficit m<sub>0</sub> = 2 and are the allowed pendant-path roots in ConfigCorePendant; joining both tips with weight-0 edges births D]w.'
    },
    ctilde: {
      name: 'Escaping core C~ = K<sub>4</sub> (6 edges)',
      plainName: 'Complete core C~ = K4',
      n: 4,
      pts: [[140, 38], [140, 126], [224, 194], [56, 194]],
      edges: [
        [0, 1, 1, 0.5], [0, 2, 1, 0.5], [0, 3, 1, 0.5],
        [1, 2, 2, 0.5], [1, 3, 0, 0.5], [2, 3, 0, 0.5]
      ],
      missing: [],
      roots: [0, 1, 2, 3],
      m0Text: 'm0 = (1, 1, 1, 1)',
      censusBadge: '42 / 729 zero-free (6 esc.)',
      thm: 'CyclesMod3/CoreClosureK3.lean',
      note: 'Planar K<sub>4</sub> has maximum degree 3 &lt; 4, so every vertex carries deficit m<sub>0</sub>(u) = 1. Under this escaping weighting, all 7 simple cycles (4 triangles and 3 four-cycles) have weight 1 or 2 (mod 3), until a fourth incident edge from outside U closes the induction.'
    },
    dw: {
      name: 'Escaping core D]w = K<sub>2,3</sub> + e (7 edges)',
      plainName: 'Three-part chord core D]w = K2,3 + e',
      n: 5,
      pts: [[68, 46], [68, 120], [68, 194], [212, 82], [212, 162]],
      edges: [
        [0, 1, 1, 0.5], [0, 3, 1, 0.5], [0, 4, 1, 0.34],
        [1, 3, 2, 0.66], [1, 4, 0, 0.34], [2, 3, 1, 0.66], [2, 4, 2, 0.5]
      ],
      missing: [],
      roots: [2],
      m0Text: 'm0 = (1, 1, 2, 1, 1)',
      censusBadge: '126 / 2,187 zero-free (2 esc.)',
      thm: 'CyclesMod3/CoreClosureK3.lean',
      note: 'Adding chord (0, 1) inside the 3-part {0, 1, 2} of K<sub>2,3</sub> leaves vertex 2 as the sole degree-2 root (m<sub>0</sub>(2) = 2), while all 7 simple cycles avoid 0 (mod 3) (126 of 2,187 weightings, versus 270 on hub-joined K<sub>2,3</sub> + e which closes directly into ConfigC2/C3).'
    }
  };

  const stateOut = document.getElementById('cwStateOut');
  const verdictOut = document.getElementById('cwVerdictOut');
  const edgesEl = document.getElementById('cwEdges');
  const leftTitle = document.getElementById('cwLeftTitle');
  const leftBadge = document.getElementById('cwLeftBadge');
  const mainSvg = document.getElementById('cwMainSvg');
  const rightTitle = document.getElementById('cwRightTitle');
  const rightBadge = document.getElementById('cwRightBadge');
  const sideSvg = document.getElementById('cwSideSvg');
  const k1L = document.getElementById('cwK1L');
  const k1V = document.getElementById('cwK1V');
  const k2L = document.getElementById('cwK2L');
  const k2V = document.getElementById('cwK2V');
  const k3L = document.getElementById('cwK3L');
  const k3V = document.getElementById('cwK3V');
  const k4L = document.getElementById('cwK4L');
  const k4V = document.getElementById('cwK4V');
  const detL = document.getElementById('cwDetL');
  const detV = document.getElementById('cwDetV');

  let curKey = 'k5';
  let weights = PRESETS.k5.edges.map(e => e[2]);

  function normKey(u, v) {
    return u < v ? u + ',' + v : v + ',' + u;
  }

  function enumerateCycles(m, edgeList, wArr) {
    const adj = Array.from({ length: m }, () => []);
    const wMap = new Map();
    edgeList.forEach((e, idx) => {
      adj[e[0]].push(e[1]);
      adj[e[1]].push(e[0]);
      wMap.set(normKey(e[0], e[1]), { w: wArr[idx], idx: idx });
    });
    adj.forEach(a => a.sort((x, y) => x - y));
    const out = [];
    for (let start = 0; start < m; start++) {
      const stack = [[start, [start]]];
      while (stack.length > 0) {
        const [u, path] = stack.pop();
        for (const nxt of adj[u]) {
          if (nxt === start && path.length >= 3) {
            if (path[1] < path[path.length - 1]) {
              let sum = 0;
              const eIdxs = [];
              const terms = [];
              for (let i = 0; i < path.length; i++) {
                const info = wMap.get(normKey(path[i], path[(i + 1) % path.length]));
                sum += info.w;
                eIdxs.push(info.idx);
                terms.push(info.w);
              }
              out.push({ verts: path.slice(), eIdxs: eIdxs, terms: terms, sum: sum, mod: sum % 3 });
            }
          } else if (nxt > start && !path.includes(nxt)) {
            stack.push([nxt, path.concat([nxt])]);
          }
        }
      }
    }
    out.sort((a, b) => a.verts.length - b.verts.length);
    return out;
  }

  function drawGraphSvg(svgEl, titleId, descId, cfg, wArr, hitCycle) {
    const pts = cfg.pts;
    const hitEdges = new Set(hitCycle ? hitCycle.eIdxs : []);
    const hitVerts = new Set(hitCycle ? hitCycle.verts : []);
    const rootVerts = new Set(cfg.roots || []);

    let poly = '';
    if (hitCycle && hitCycle.verts.length === 3) {
      const pstr = hitCycle.verts.map(v => pts[v][0] + ',' + pts[v][1]).join(' ');
      poly = '<polygon class="km-poly-accent" points="' + pstr + '"/>';
    }

    const lines = [];
    for (const mEdge of cfg.missing || []) {
      const p0 = pts[mEdge[0]], p1 = pts[mEdge[1]];
      lines.push('<line class="km-ch-cross" x1="' + p0[0] + '" y1="' + p0[1] + '" x2="' + p1[0] + '" y2="' + p1[1] + '"/>');
    }
    cfg.edges.forEach((e, idx) => {
      if (hitEdges.has(idx)) return;
      const p0 = pts[e[0]], p1 = pts[e[1]];
      const cls = hitCycle ? 'cw-e' : 'cw-e cw-e-stall';
      lines.push('<line class="' + cls + '" x1="' + p0[0] + '" y1="' + p0[1] + '" x2="' + p1[0] + '" y2="' + p1[1] + '"/>');
    });
    cfg.edges.forEach((e, idx) => {
      if (!hitEdges.has(idx)) return;
      const p0 = pts[e[0]], p1 = pts[e[1]];
      lines.push('<line class="cw-e cw-e-hit" x1="' + p0[0] + '" y1="' + p0[1] + '" x2="' + p1[0] + '" y2="' + p1[1] + '"/>');
    });

    const wtags = cfg.edges.map((e, idx) => {
      const p0 = pts[e[0]], p1 = pts[e[1]], t = e[3];
      let mx = Math.round(p0[0] + (p1[0] - p0[0]) * t);
      const my = Math.round(p0[1] + (p1[1] - p0[1]) * t);
      if (curKey === 'dw' && e[0] === 0 && e[1] === 1) mx -= 18;
      const hitAttr = hitEdges.has(idx) ? ' data-hit="true"' : '';
      return '<g class="cw-w"' + hitAttr + '><rect x="' + (mx - 9) + '" y="' + (my - 8) + '" width="18" height="16"/><text x="' + mx + '" y="' + my + '">' + wArr[idx] + '</text></g>';
    }).join('');

    const verts = pts.map((p, v) => {
      const hi = hitVerts.has(v) ? ' data-hi="accent"' : ((!hitCycle && rootVerts.has(v)) ? ' data-hi="copper"' : '');
      return '<g class="km-v"' + hi + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12.5"/><text x="' + p[0] + '" y="' + p[1] + '">' + v + '</text></g>';
    }).join('');

    svgEl.innerHTML =
      '<title id="' + titleId + '">' + cfg.plainName + ' under Z/3Z edge weights</title>' +
      '<desc id="' + descId + '">' + (hitCycle ? 'Zero-sum cycle (' + hitCycle.verts.join(', ') + ') highlighted.' : 'All simple cycles avoid 0 mod 3.') + '</desc>' +
      poly +
      '<g aria-hidden="true">' + lines.join('') + '</g>' +
      '<g class="cw-wtags" aria-hidden="true">' + wtags + '</g>' +
      '<g class="km-verts" aria-hidden="true">' + verts + '</g>';
  }

  function drawSpectrumSvg(cfg, cycles, counts, hitCycle) {
    const total = cycles.length || 1;
    const barMaxW = 168;
    const bars = [0, 1, 2].map((res, rIdx) => {
      const y = 38 + rIdx * 34;
      const cnt = counts[res];
      const w = Math.max(cnt > 0 ? 6 : 0, Math.round((cnt / total) * barMaxW));
      const cls = res === 0 ? (cnt > 0 ? 'cw-bar-zero' : 'cw-bar-empty') : 'cw-bar-nonzero';
      return '<text class="cw-spec-lbl" x="16" y="' + (y + 10) + '">' + res + ' mod 3</text>' +
        '<rect class="cw-bar-bg" x="78" y="' + y + '" width="' + barMaxW + '" height="18"/>' +
        (w > 0 ? '<rect class="' + cls + '" x="78" y="' + y + '" width="' + w + '" height="18"/>' : '') +
        '<text class="cw-spec-val" x="254" y="' + (y + 10) + '">' + cnt + '</text>';
    }).join('');

    const sample = hitCycle
      ? [hitCycle].concat(cycles.filter(c => c !== hitCycle).slice(0, 3))
      : cycles.slice(0, 4);
    const rows = sample.map((c, idx) => {
      const y = 164 + idx * 19;
      const cycStr = '(' + c.verts.concat([c.verts[0]]).join('-') + ')';
      const resStr = 'sum ' + c.sum + ' = ' + c.mod + ' mod 3';
      const cls = c.mod === 0 ? 'cw-row-hit' : 'cw-row-miss';
      return '<text class="' + cls + '" x="16" y="' + y + '">' + cycStr + '</text>' +
        '<text class="' + cls + '" x="264" y="' + y + '" text-anchor="end">' + resStr + '</text>';
    }).join('');

    sideSvg.innerHTML =
      '<title id="cwSideTitle">Cycle weight residue distribution modulo 3</title>' +
      '<desc id="cwSideDesc">Counts of simple cycles congruent to 0, 1, and 2 modulo 3 with sample cycle sums.</desc>' +
      '<text class="pc-rail-lbl" x="16" y="22">Cycle residue distribution (' + cycles.length + ' simple cycles)</text>' +
      '<g aria-hidden="true">' + bars + '</g>' +
      '<line class="pc-sep" x1="16" y1="142" x2="264" y2="142"/>' +
      '<g aria-hidden="true">' + rows + '</g>';
  }

  function render() {
    const cfg = PRESETS[curKey];
    for (const btn of root.querySelectorAll('[data-cw-preset]')) {
      btn.setAttribute('aria-pressed', btn.dataset.cwPreset === curKey ? 'true' : 'false');
    }
    for (const tr of root.querySelectorAll('#cwSeqBody tr[data-cw-row]')) {
      if (tr.dataset.cwRow === curKey) tr.setAttribute('data-current', 'true');
      else tr.removeAttribute('data-current');
    }

    const cycles = enumerateCycles(cfg.n, cfg.edges, weights);
    const counts = [0, 0, 0];
    for (const c of cycles) counts[c.mod]++;
    const hitCycle = cycles.find(c => c.mod === 0) || null;
    const hitEdgeSet = new Set(hitCycle ? hitCycle.eIdxs : []);

    edgesEl.innerHTML = cfg.edges.map((e, idx) =>
      '<button type="button" class="nnm-pill cw-pill" data-cw-edge="' + idx + '"' +
      (hitEdgeSet.has(idx) ? ' data-on-cycle="true"' : '') +
      '>(' + e[0] + ', ' + e[1] + '): ' + weights[idx] + '</button>'
    ).join('');

    stateOut.innerHTML = cfg.name + ' / Z/3Z pure-edge weighting';
    if (hitCycle) {
      const pathStr = hitCycle.verts.concat([hitCycle.verts[0]]).join(' - ');
      verdictOut.dataset.valid = 'true';
      verdictOut.innerHTML = '0 mod 3 cycle found: (' + pathStr + ') sum = ' + hitCycle.terms.join(' + ') + ' = ' + hitCycle.sum + ' = 0 (mod 3)';
    } else {
      verdictOut.dataset.valid = 'false';
      verdictOut.innerHTML = 'Zero-cycle-free witness: 0 of ' + cycles.length + ' simple cycles divisible by 3';
    }

    leftTitle.innerHTML = cfg.name;
    leftBadge.dataset.tone = hitCycle ? 'accent' : 'copper';
    leftBadge.innerHTML = cfg.censusBadge;
    drawGraphSvg(mainSvg, 'cwMainTitle', 'cwMainDesc', cfg, weights, hitCycle);

    rightTitle.innerHTML = 'Cycle residues modulo 3';
    rightBadge.dataset.tone = hitCycle ? 'accent' : 'copper';
    rightBadge.innerHTML = counts[0] + ' of ' + cycles.length + ' cycles = 0 mod 3';
    drawSpectrumSvg(cfg, cycles, counts, hitCycle);

    k1L.innerHTML = 'Simple cycles';
    k1V.innerHTML = counts[0] + ' of ' + cycles.length + ' hit 0 (mod 3)';
    k2L.innerHTML = 'Residue tally';
    k2V.innerHTML = '0:' + counts[0] + ' / 1:' + counts[1] + ' / 2:' + counts[2];
    k3L.innerHTML = 'Deficit / deg';
    k3V.innerHTML = cfg.m0Text;
    k4L.innerHTML = 'Lean module';
    k4V.innerHTML = '<code>' + cfg.thm + '</code>';
    detL.innerHTML = 'Cycle-weight &amp; deficit-induction check';
    detV.innerHTML = cfg.note;
  }

  root.addEventListener('click', (ev) => {
    const pBtn = ev.target.closest('[data-cw-preset]');
    if (pBtn) {
      curKey = pBtn.dataset.cwPreset;
      weights = PRESETS[curKey].edges.map(e => e[2]);
      render();
      return;
    }
    const eBtn = ev.target.closest('[data-cw-edge]');
    if (eBtn) {
      const idx = Number(eBtn.dataset.cwEdge);
      weights[idx] = (weights[idx] + 1) % 3;
      render();
    }
  });

  root.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    const btn = ev.target.closest('button');
    if (!btn || !btn.parentElement) return;
    const btns = [...btn.parentElement.querySelectorAll('button:not([disabled])')];
    const idx = btns.indexOf(btn);
    if (idx < 0) return;
    ev.preventDefault();
    const next = btns[(idx + (ev.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
    next.focus();
    next.click();
  });
})();
