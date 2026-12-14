(function () {
  const root = document.getElementById('pc-workbench');
  if (!root) return;

  const PRESETS = {
    w6: {
      n: 6,
      rowKey: '6',
      label: 'n = 6 Welch (p = 7, root 3)',
      f: [0, 2, 1, 5, 3, 4],
      welchNote: 'Setting f(i) + 1 &equiv; 3<sup>i</sup> (mod 7) gives f = (0, 2, 1, 5, 3, 4).',
      thm: 'isWelch_imp_isSinglyPeriodic',
      isPeriodic: true
    },
    w4: {
      n: 4,
      rowKey: '4',
      label: 'n = 4 Welch (p = 5, root 2)',
      f: [0, 1, 3, 2],
      welchNote: 'Setting f(i) + 1 &equiv; 2<sup>i</sup> (mod 5) gives f = (0, 1, 3, 2), generating 8 Welch arrays across roots {2, 3} and 4 shifts.',
      thm: 'isCircularCostas_iff_isWelch_of_prime',
      isPeriodic: true
    },
    odd5: {
      n: 5,
      rowKey: 'odd',
      label: 'n = 5 Costas (odd obstruction)',
      f: [0, 2, 3, 1, 4],
      welchNote: 'At odd n = 5, f = (0, 2, 3, 1, 4) is Costas at s = 0, yet 5 &middot; 4 / 2 = 10 &equiv; 0 (mod 5) forces consecutive row steps in &Zopf;/5&Zopf; to repeat.',
      thm: 'not_isSinglyPeriodic_of_odd',
      isPeriodic: false
    },
    c8: {
      n: 8,
      rowKey: '8',
      label: 'n = 8 Costas + step-bijective (mod 9 = 3*3)',
      f: [0, 4, 5, 2, 7, 6, 1, 3],
      welchNote: 'At composite n + 1 = 9, c<sub>8</sub> = (0, 4, 5, 2, 7, 6, 1, 3) is one of 12 permutations in S<sub>8</sub> satisfying both IsCostas and full &delta;<sub>a</sub> step bijectivity (with antipodal f(0) = 0, f(4) = 7), yet cyclic rotation breaks Costas.',
      thm: 'golomb_taylor_upto_fifteen',
      isPeriodic: false
    }
  };

  const stateOut = document.getElementById('pcStateOut');
  const verdictOut = document.getElementById('pcVerdictOut');
  const shiftsEl = document.getElementById('pcShifts');
  const lagsEl = document.getElementById('pcLags');
  const leftTitle = document.getElementById('pcLeftTitle');
  const leftBadge = document.getElementById('pcLeftBadge');
  const boardSvg = document.getElementById('pcBoardSvg');
  const rightTitle = document.getElementById('pcRightTitle');
  const rightBadge = document.getElementById('pcRightBadge');
  const diffSvg = document.getElementById('pcDiffSvg');
  const k1L = document.getElementById('pcK1L');
  const k1V = document.getElementById('pcK1V');
  const k2L = document.getElementById('pcK2L');
  const k2V = document.getElementById('pcK2V');
  const k3L = document.getElementById('pcK3L');
  const k3V = document.getElementById('pcK3V');
  const k4L = document.getElementById('pcK4L');
  const k4V = document.getElementById('pcK4V');
  const detL = document.getElementById('pcDetL');
  const detV = document.getElementById('pcDetV');

  let presetKey = 'w6';
  let shift = 0;
  let lag = 1;

  function sgn(v) {
    return (v >= 0 ? '+' : '') + v;
  }

  function windowCollisions(g) {
    const m = g.length;
    const seen = new Map();
    const dupPairs = [];
    for (let i = 0; i < m; i++) {
      for (let j = i + 1; j < m; j++) {
        const key = (j - i) + ',' + (g[j] - g[i]);
        if (seen.has(key)) {
          dupPairs.push([seen.get(key), [i, j], j - i, g[j] - g[i]]);
        } else {
          seen.set(key, [i, j]);
        }
      }
    }
    return dupPairs;
  }

  function stepResidues(f) {
    const m = f.length;
    const inv = new Array(m);
    for (let i = 0; i < m; i++) inv[f[i]] = i;
    const steps = [];
    for (let a = 0; a < m - 1; a++) {
      steps.push(((inv[a + 1] - inv[a]) % m + m) % m);
    }
    const uniq = new Set(steps);
    return { inv: inv, steps: steps, bijective: uniq.size === m - 1 && !uniq.has(0) };
  }

  function lagAnalysis(f, d) {
    const m = f.length;
    const modP = m + 1;
    const jumps = [];
    const resList = [];
    const zCounts = new Map();
    const rCounts = new Map();
    for (let i = 0; i < m; i++) {
      const z = f[(i + d) % m] - f[i];
      const r = ((z % modP) + modP) % modP;
      jumps.push(z);
      resList.push(r);
      zCounts.set(z, (zCounts.get(z) || 0) + 1);
      rCounts.set(r, (rCounts.get(r) || 0) + 1);
    }
    const zSet = new Set(jumps);
    const collidedC = [];
    for (let delta = 2; delta <= m - 1; delta++) {
      if (zSet.has(delta) && zSet.has(-(modP - delta))) collidedC.push(delta);
    }
    return {
      jumps: jumps,
      resList: resList,
      zCounts: zCounts,
      rCounts: rCounts,
      zInj: zSet.size === m,
      modInj: rCounts.size === m && !rCounts.has(0),
      collidedC: collidedC
    };
  }

  function renderBoardSvg(cfg, g, dups, lagInfo) {
    const m = cfg.n;
    const x0 = 44, x1 = 224, yTop = 24, yBot = 204;
    const step = m > 1 ? (x1 - x0) / (m - 1) : 0;
    const cx = i => Math.round(x0 + i * step);
    const cy = val => Math.round(yBot - val * step);

    const grid = [];
    for (let i = 0; i < m; i++) {
      grid.push('<line x1="' + cx(i) + '" y1="' + yTop + '" x2="' + cx(i) + '" y2="' + yBot + '"/>');
      grid.push('<line x1="' + x0 + '" y1="' + cy(i) + '" x2="' + x1 + '" y2="' + cy(i) + '"/>');
    }
    grid.push('<line class="pc-seam" x1="248" y1="18" x2="248" y2="210"/>');

    const vecs = [];
    const badCols = new Set();
    if (dups.length > 0) {
      const [pA, pB] = dups[0];
      for (const pr of [pA, pB]) {
        badCols.add(pr[0]);
        badCols.add(pr[1]);
        vecs.push('<line class="pc-vec pc-vec-bad" x1="' + cx(pr[0]) + '" y1="' + cy(g[pr[0]]) + '" x2="' + cx(pr[1]) + '" y2="' + cy(g[pr[1]]) + '"/>');
      }
    } else {
      for (let i = 0; i < m; i++) {
        const j = (i + lag) % m;
        const z = g[j] - g[i];
        const isDupZ = (lagInfo.zCounts.get(z) || 0) > 1;
        const cls = isDupZ ? 'pc-vec pc-vec-bad' : 'pc-vec';
        if (j > i) {
          vecs.push('<line class="' + cls + '" x1="' + cx(i) + '" y1="' + cy(g[i]) + '" x2="' + cx(j) + '" y2="' + cy(g[j]) + '"/>');
        } else {
          const midY = Math.round((cy(g[i]) + cy(g[j])) / 2);
          vecs.push('<path class="' + cls + ' pc-vec-wrap" d="M ' + cx(i) + ' ' + cy(g[i]) + ' Q 254 ' + midY + ' 248 ' + cy(g[j]) + '"/>');
        }
      }
    }

    const rDot = m >= 8 ? 8.5 : 9.5;
    const dots = [];
    for (let i = 0; i < m; i++) {
      const v = g[i];
      const isAnti = (m % 2 === 0) && (v === 0 || v === m - 1);
      const isBad = badCols.has(i);
      const attr = isBad ? ' data-bad="true"' : (isAnti ? ' data-anti="true"' : '');
      const rad = (isAnti || isBad) ? rDot + 1 : rDot;
      dots.push('<g class="pc-dot"' + attr + '><circle cx="' + cx(i) + '" cy="' + cy(v) + '" r="' + rad + '"/><text x="' + cx(i) + '" y="' + cy(v) + '">' + v + '</text></g>');
    }

    const axes = [];
    for (let i = 0; i < m; i++) {
      axes.push('<text x="' + cx(i) + '" y="226">c' + i + '</text>');
      axes.push('<text x="22" y="' + cy(i) + '">' + i + '</text>');
    }
    axes.push('<text x="244" y="242">wrap s=' + shift + '</text>');

    boardSvg.innerHTML =
      '<title id="pcBoardTitle">' + cfg.label + ' board at cyclic column shift s = ' + shift + '</title>' +
      '<desc id="pcBoardDesc">' + m + ' by ' + m + ' Costas grid showing shifted values [' + g.join(', ') + '] and displacement vectors.</desc>' +
      '<g class="pc-grid" aria-hidden="true">' + grid.join('') + '</g>' +
      '<g class="pc-vecs" aria-hidden="true">' + vecs.join('') + '</g>' +
      '<g class="pc-dots" aria-hidden="true">' + dots.join('') + '</g>' +
      '<g class="pc-axes" aria-hidden="true">' + axes.join('') + '</g>';
  }

  function renderDiffSvg(cfg, g, lagInfo, stepInfo) {
    const m = cfg.n;
    const modP = m + 1;
    const padX = 18, spanW = 244;
    const zW = Math.min(34, Math.floor((spanW - (m - 1) * 4) / m));
    const zGap = m > 1 ? (spanW - zW) / (m - 1) : 0;
    const zx = i => Math.round(padX + i * zGap + zW / 2);

    const rW = zW;
    const rGap = m > 1 ? (spanW - rW) / (m - 1) : 0;
    const rx = r => Math.round(padX + (r - 1) * rGap + rW / 2);

    const arcs = [];
    const zBoxes = [];
    for (let i = 0; i < m; i++) {
      const z = lagInfo.jumps[i];
      const r = lagInfo.resList[i];
      const isDupZ = (lagInfo.zCounts.get(z) || 0) > 1;
      const isDupR = (lagInfo.rCounts.get(r) || 0) > 1 || r === 0;
      const bad = isDupZ || isDupR;
      if (r >= 1 && r <= m) {
        arcs.push('<line class="pc-fold' + (bad ? ' pc-fold-bad' : '') + '" x1="' + zx(i) + '" y1="58" x2="' + rx(r) + '" y2="134"/>');
      }
      zBoxes.push('<g class="pc-box" data-state="' + (bad ? 'bad' : 'ok') + '"><rect x="' + Math.round(zx(i) - zW / 2) + '" y="36" width="' + zW + '" height="22"/><text x="' + zx(i) + '" y="47">' + sgn(z) + '</text></g>');
    }

    const mBoxes = [];
    for (let r = 1; r <= m; r++) {
      const cnt = lagInfo.rCounts.get(r) || 0;
      const st = cnt === 1 ? 'ok' : (cnt > 1 ? 'bad' : 'omit');
      mBoxes.push('<g class="pc-box" data-state="' + st + '"><rect x="' + Math.round(rx(r) - rW / 2) + '" y="134" width="' + rW + '" height="22"/><text x="' + rx(r) + '" y="145">' + r + '</text></g>');
    }

    const sCount = m - 1;
    const sW = Math.min(42, Math.floor((spanW - (sCount - 1) * 4) / sCount));
    const sGap = sCount > 1 ? (spanW - sW) / (sCount - 1) : 0;
    const sCounts = new Map();
    for (const v of stepInfo.steps) sCounts.set(v, (sCounts.get(v) || 0) + 1);
    const sBoxes = [];
    for (let a = 0; a < sCount; a++) {
      const sv = stepInfo.steps[a];
      const sx = Math.round(padX + a * sGap + sW / 2);
      const st = (sCounts.get(sv) || 0) === 1 && sv !== 0 ? 'ok' : 'bad';
      const txt = m >= 8 ? String(sv) : (a + ':' + sv);
      sBoxes.push('<g class="pc-box" data-state="' + st + '"><rect x="' + Math.round(sx - sW / 2) + '" y="208" width="' + sW + '" height="22"/><text x="' + sx + '" y="219">' + txt + '</text></g>');
    }

    const stepSum = stepInfo.steps.reduce((acc, v) => acc + v, 0) % m;
    const zLbl = 'Jumps in Z at lag d = ' + lag + ' (' + (lagInfo.zInj ? m + ' distinct' : 'collision in Z') + ')';
    const rLbl = 'Residues mod n + 1 = ' + modP + ' (|C' + lag + '| = ' + lagInfo.collidedC.length + ')';
    const sLbl = 'Value steps mod n = ' + m + ': ' + (stepInfo.bijective ? 'bijective (sum ' + stepSum + ')' : 'collides (not bij.)');

    diffSvg.innerHTML =
      '<title id="pcDiffTitle">Integer versus ZMod ' + modP + ' jump fold at lag d = ' + lag + '</title>' +
      '<desc id="pcDiffDesc">Integer jumps [' + lagInfo.jumps.map(sgn).join(', ') + '] mapped modulo ' + modP + ' alongside ZMod ' + m + ' consecutive value steps.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="24">' + zLbl + '</text>' +
      '<g class="pc-arcs" aria-hidden="true">' + arcs.join('') + '</g>' +
      '<g class="pc-znodes" aria-hidden="true">' + zBoxes.join('') + '</g>' +
      '<text class="pc-rail-lbl" x="14" y="124">' + rLbl + '</text>' +
      '<g class="pc-mnodes" aria-hidden="true">' + mBoxes.join('') + '</g>' +
      '<line class="pc-sep" x1="14" y1="176" x2="266" y2="176"/>' +
      '<text class="pc-rail-lbl" x="14" y="196">' + sLbl + '</text>' +
      '<g class="pc-snodes" aria-hidden="true">' + sBoxes.join('') + '</g>';
  }

  function render() {
    const cfg = PRESETS[presetKey];
    const m = cfg.n;
    if (shift >= m) shift = 0;
    if (lag >= m || lag < 1) lag = 1;

    for (const btn of root.querySelectorAll('[data-pc-preset]')) {
      btn.setAttribute('aria-pressed', btn.dataset.pcPreset === presetKey ? 'true' : 'false');
    }
    shiftsEl.innerHTML = Array.from({ length: m }, (_, s) =>
      '<button type="button" class="nnm-pill pc-pill" data-pc-s="' + s + '" aria-pressed="' + (s === shift ? 'true' : 'false') + '">s = ' + s + '</button>'
    ).join('');
    lagsEl.innerHTML = Array.from({ length: m - 1 }, (_, idx) => {
      const d = idx + 1;
      return '<button type="button" class="nnm-pill pc-pill" data-pc-d="' + d + '" aria-pressed="' + (d === lag ? 'true' : 'false') + '">lag d = ' + d + '</button>';
    }).join('');

    for (const tr of root.querySelectorAll('#pcSeqBody tr[data-pc-row]')) {
      if (tr.dataset.pcRow === cfg.rowKey) tr.setAttribute('data-current', 'true');
      else tr.removeAttribute('data-current');
    }

    const g = Array.from({ length: m }, (_, i) => cfg.f[(i + shift) % m]);
    const dups = windowCollisions(g);
    const lagInfo = lagAnalysis(g, lag);
    const stepInfo = stepResidues(g);
    const totalPairs = (m * (m - 1)) / 2;

    stateOut.innerHTML = cfg.label + ' / Shift s = ' + shift + ', cyclic lag d = ' + lag;
    if (cfg.isPeriodic) {
      verdictOut.dataset.valid = 'true';
      verdictOut.innerHTML = 'All ' + m + ' cyclic shifts stay Costas; C<sub>' + lag + '</sub> empty (Welch mod ' + (m + 1) + ')';
    } else if (dups.length > 0) {
      const [pA, pB, dh, dv] = dups[0];
      verdictOut.dataset.valid = 'false';
      verdictOut.innerHTML = 'Shift s = ' + shift + ' fails Costas: (' + pA[0] + ', ' + pA[1] + ') and (' + pB[0] + ', ' + pB[1] + ') share (' + sgn(dh) + ', ' + sgn(dv) + ')';
    } else {
      verdictOut.dataset.valid = 'false';
      verdictOut.innerHTML = 'Shift s = ' + shift + ' is Costas, yet cyclic wrap fails IsSinglyPeriodic (try s = 1)';
    }

    leftTitle.innerHTML = 'Toroidal Costas grid (s = ' + shift + ')';
    leftBadge.dataset.tone = dups.length === 0 ? 'accent' : 'copper';
    leftBadge.innerHTML = dups.length === 0
      ? totalPairs + ' / ' + totalPairs + ' vectors distinct'
      : dups.length + (dups.length === 1 ? ' colliding pair' : ' colliding pairs');

    rightTitle.innerHTML = 'Z vs ZMod ' + (m + 1) + ' jumps (lag d = ' + lag + ')';
    rightBadge.dataset.tone = (lagInfo.zInj && lagInfo.modInj) ? 'accent' : 'copper';
    rightBadge.innerHTML = lagInfo.modInj
      ? '|C<sub>' + lag + '</sub>| = 0 (circular)'
      : (lagInfo.collidedC.length > 0
          ? 'C<sub>' + lag + '</sub> = {' + lagInfo.collidedC.join(',') + '}'
          : 'collision in Z');

    renderBoardSvg(cfg, g, dups, lagInfo);
    renderDiffSvg(cfg, g, lagInfo, stepInfo);

    k1L.innerHTML = 'Window shift s = ' + shift;
    k1V.innerHTML = dups.length === 0
      ? 'Costas (' + totalPairs + ' pairs ok)'
      : 'Fails (' + dups[0][0][0] + ',' + dups[0][0][1] + ') = (' + dups[0][1][0] + ',' + dups[0][1][1] + ')';
    k2L.innerHTML = 'Lag d = ' + lag + ' in Z';
    k2V.innerHTML = '[' + lagInfo.jumps.map(sgn).join(', ') + ']';
    k3L.innerHTML = 'Mod ' + (m + 1) + ' / steps';
    k3V.innerHTML = '|C<sub>' + lag + '</sub>| = ' + lagInfo.collidedC.length + ' / ' + (stepInfo.bijective ? 'steps bij.' : 'steps collide');
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>' + cfg.thm + '</code>';

    detL.innerHTML = 'Toroidal wrap, modular fold &amp; step-bijection check';
    let extra = '';
    if (dups.length > 0) {
      const [pA, pB, dh, dv] = dups[0];
      extra = ' At shift s = ' + shift + ', columns (' + pA[0] + ', ' + pA[1] + ') and (' + pB[0] + ', ' + pB[1] + ') produce the same integer displacement (' + sgn(dh) + ', ' + sgn(dv) + ').';
    } else if (!lagInfo.zInj) {
      extra = ' Even though shift s = ' + shift + ' is Costas on non-wrapping pairs, cyclic lag d = ' + lag + ' repeats an integer jump across the cylinder seam, so rotating columns breaks Costas.';
    } else if (cfg.isPeriodic) {
      const antiCol = (stepInfo.inv[m - 1] - stepInfo.inv[0] + m) % m;
      extra = ' Every cyclic shift s &isin; {0..' + (m - 1) + '} stays Costas, antipodal separation is ' + antiCol + ' = ' + m + '/2 (mod ' + m + '), and lag-' + lag + ' jumps map bijectively onto {1..' + m + '} mod ' + (m + 1) + '.';
    }
    if (lagInfo.collidedC.length > 0) {
      const del = lagInfo.collidedC[0];
      extra += ' Complementary-sign jumps +' + del + ' and &minus;' + ((m + 1) - del) + ' fold onto the same residue ' + del + ' mod ' + (m + 1) + '.';
    }
    detV.innerHTML = cfg.welchNote + extra;
  }

  root.addEventListener('click', (ev) => {
    const pBtn = ev.target.closest('[data-pc-preset]');
    if (pBtn) {
      presetKey = pBtn.dataset.pcPreset;
      shift = 0;
      lag = 1;
      render();
      return;
    }
    const sBtn = ev.target.closest('[data-pc-s]');
    if (sBtn) {
      shift = Number(sBtn.dataset.pcS);
      render();
      return;
    }
    const dBtn = ev.target.closest('[data-pc-d]');
    if (dBtn) {
      lag = Number(dBtn.dataset.pcD);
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
