(function () {
  const root = document.getElementById('tc-workbench');
  if (!root) return;

  const stateOut = document.getElementById('tcStateOut');
  const verdictOut = document.getElementById('tcVerdictOut');
  const presetsEl = document.getElementById('tcPresets');
  const picksEl = document.getElementById('tcPicks');
  const leftTitle = document.getElementById('tcLeftTitle');
  const leftBadge = document.getElementById('tcLeftBadge');
  const leftSvg = document.getElementById('tcLeftSvg');
  const rightTitle = document.getElementById('tcRightTitle');
  const rightBadge = document.getElementById('tcRightBadge');
  const rightSvg = document.getElementById('tcRightSvg');
  const k1L = document.getElementById('tcK1L');
  const k1V = document.getElementById('tcK1V');
  const k2L = document.getElementById('tcK2L');
  const k2V = document.getElementById('tcK2V');
  const k3L = document.getElementById('tcK3L');
  const k3V = document.getElementById('tcK3V');
  const k4L = document.getElementById('tcK4L');
  const k4V = document.getElementById('tcK4V');
  const detL = document.getElementById('tcDetL');
  const detV = document.getElementById('tcDetV');

  const WITNESS_S8 = [
    [9, 2], [3, 0], [4, 6], [6, 0], [0, 1], [2, 8], [3, 8], [2, 7]
  ];

  const DECOMP_PRESETS = {
    k8_cic: {
      btn: 'K<sub>8</sub> LLRRRR (C-I-C)',
      n: 8,
      code: 'LLRRRR',
      switches: 1,
      valid: true,
      symClass: 'Non-rotational C-I-C',
      thm: 'single_switch_convex_decomp_eight',
      paths: [
        [7, 2, 3, 6, 4, 1, 0, 5],
        [4, 0, 3, 7, 5, 2, 1, 6],
        [1, 5, 6, 2, 0, 7, 4, 3],
        [2, 4, 5, 3, 1, 7, 6, 0]
      ],
      verdict: '4 disjoint paths partition all 28 / 28 edges (non-rotational)',
      det: 'On convex K<sub>8</sub>, single-switch code LLRRRR cannot arise from cyclic shifts of one starter path or Walecki relabeling, yet splicing two disjoint boundary arcs decouples consecutive turns so four non-rotational LLRRRR paths partition all 28 edges.'
    },
    k6_llrr: {
      btn: 'K<sub>6</sub> LLRR (2 mod 4)',
      n: 6,
      code: 'LLRR',
      switches: 1,
      valid: true,
      symClass: 'Antipodal half-turn terrace',
      thm: 'balanced_two_run_convex_decomp',
      paths: [
        [0, 4, 5, 2, 1, 3],
        [1, 5, 0, 3, 2, 4],
        [2, 0, 1, 4, 3, 5]
      ],
      verdict: '3 antipodal terrace paths partition all 15 / 15 edges (closes n = 2 mod 4)',
      det: 'Coprime modular multipliers of Walecki paths yield L<sup>m&minus;1</sup>R<sup>m&minus;1</sup> only when 4 divides n; pairing a half-path with its antipodal +m shift constructs balanced two-run terraces for every even n = 2m &ge; 4, including K<sub>6</sub> (n &equiv; 2 mod 4).'
    },
    k6_lrlr: {
      btn: 'K<sub>6</sub> LRLR (Walecki)',
      n: 6,
      code: 'LRLR',
      switches: 3,
      valid: true,
      symClass: 'Walecki shift-by-1 orbit',
      thm: 'zigzag_convex_decomp',
      paths: [
        [0, 1, 5, 2, 4, 3],
        [1, 2, 0, 3, 5, 4],
        [2, 3, 1, 4, 0, 5]
      ],
      verdict: '3 Walecki zigzag paths partition all 15 / 15 edges of convex K<sub>6</sub>',
      det: 'Walecki&rsquo;s classical zigzag construction alternates counterclockwise and clockwise steps +1, &minus;2, +3, &minus;4, +5 modulo 2m so every interior turn alternates L, R, L, R and m cyclic rotations partition K<sub>2m</sub>.'
    },
    k6_llll: {
      btn: 'K<sub>6</sub> LLLL (spiral)',
      n: 6,
      code: 'LLLL',
      switches: 0,
      valid: true,
      symClass: 'All-left level relabeling',
      thm: 'allLeft_convex_decomp',
      paths: [
        [0, 1, 2, 3, 4, 5],
        [1, 3, 5, 0, 2, 4],
        [2, 5, 1, 4, 0, 3]
      ],
      verdict: '3 monotone-turn LLLL paths partition all 15 / 15 edges (Theorem 1.7)',
      det: 'Relabeling Walecki&rsquo;s vertices by nested level pairs keeps consecutive cyclic step sums strictly below 2m at every interior vertex, decomposing convex K<sub>2m</sub> into m all-left L<sup>2m&minus;2</sup> paths.'
    },
    k6_lrrl: {
      btn: 'K<sub>6</sub> LRRL (unsat)',
      n: 6,
      code: 'LRRL',
      switches: 2,
      valid: false,
      symClass: 'Obstructed (switches = 2)',
      thm: 'convexDecomposable_six_iff',
      paths: [
        [1, 2, 0, 5, 3, 4],
        [1, 3, 0, 5, 2, 4]
      ],
      verdict: 'Impossible on K<sub>6</sub>: each LRRL path uses 0 or 2 of the 3 main diagonals',
      det: 'Lean&rsquo;s complete K<sub>6</sub> classification proves ConvexDecomposable 6 w iff switches(w) &ne; 2 (10 of 16 codes): every LRRL path hits either 0 main diagonals (sample P1) or 2 main diagonals (sample P2), so no 3 edge-disjoint LRRL paths can sum to all 3 antipodal diagonals {0,3}, {1,4}, {2,5}.'
    }
  };

  const BOUNDS_DATA = {
    6: { n: 6, f1: 180, f3: 240, f4: 150, row: 6 },
    8: { n: 8, f1: 5040, f3: 4480, f4: 4200, row: 8 },
    10: { n: 10, f1: 226800, f3: 201600, f4: 157500, row: 10 },
    14: { n: 14, f1: 1362160800, f3: 1076275200, f4: 788287500, row: 14 }
  };

  let mode = 'decomp';
  let decompKey = 'k8_cic';
  let pickIdx = 0;
  let walshPreset = 's8';
  let walshPick = 0;
  let boundN = 8;
  let walshCache = null;

  function fmt(x) {
    return x.toLocaleString('en-US');
  }

  function orient2D(p, q, r) {
    return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  }

  function convexTurn(m, a, b, c) {
    const d1 = (b + m - a) % m;
    const d2 = (c + m - a) % m;
    return d1 < d2 ? 'L' : 'R';
  }

  function polyCoords(m) {
    const cx = 140, cy = 126, r = 86;
    const out = [];
    for (let i = 0; i < m; i++) {
      const ang = Math.PI / 2 + (2 * Math.PI * i) / m;
      out.push([Math.round(cx + r * Math.cos(ang)), Math.round(cy - r * Math.sin(ang))]);
    }
    return out;
  }

  function ensureWalshCache() {
    if (walshCache) return walshCache;
    function enumSet(pts) {
      const m = pts.length;
      const used = new Uint8Array(m);
      const cur = new Int32Array(m);
      const counts = Object.create(null);
      const samples = Object.create(null);
      function dfs(depth) {
        if (depth === m) {
          let s = '';
          for (let i = 0; i < m - 2; i++) {
            s += orient2D(pts[cur[i]], pts[cur[i + 1]], pts[cur[i + 2]]) > 0 ? 'L' : 'R';
          }
          counts[s] = (counts[s] || 0) + 1;
          if (!samples[s]) samples[s] = Array.from(cur);
          return;
        }
        for (let v = 0; v < m; v++) {
          if (used[v]) continue;
          used[v] = 1;
          cur[depth] = v;
          dfs(depth + 1);
          used[v] = 0;
        }
      }
      dfs(0);
      return { counts: counts, samples: samples };
    }
    walshCache = {
      s8: enumSet(WITNESS_S8),
      s7: enumSet(WITNESS_S8.slice(0, 7))
    };
    return walshCache;
  }

  function syncTableRow(rowN) {
    for (const tr of root.querySelectorAll('#tcSeqBody tr[data-tc-row]')) {
      if (Number(tr.dataset.tcRow) === rowN) tr.setAttribute('data-current', 'true');
      else tr.removeAttribute('data-current');
    }
  }

  function renderDecompMode() {
    const cfg = DECOMP_PRESETS[decompKey];
    if (pickIdx >= cfg.paths.length) pickIdx = 0;
    syncTableRow(cfg.n);

    presetsEl.innerHTML = Object.keys(DECOMP_PRESETS).map(k =>
      '<button type="button" data-tc-preset="' + k + '" aria-pressed="' + (k === decompKey ? 'true' : 'false') + '">' + DECOMP_PRESETS[k].btn + '</button>'
    ).join('');
    picksEl.innerHTML = cfg.paths.map((_, idx) => {
      const lbl = cfg.valid ? ('Path P' + (idx + 1)) : ('Sample ' + (idx + 1));
      return '<button type="button" class="nnm-pill tc-pill" data-tc-pick="' + idx + '" aria-pressed="' + (idx === pickIdx ? 'true' : 'false') + '">' + lbl + '</button>';
    }).join('');

    const path = cfg.paths[pickIdx];
    const pts = polyCoords(cfg.n);
    const ringStr = pts.map(p => p[0] + ',' + p[1]).join(' ');
    const turns = [];
    const turnAtVertex = Object.create(null);
    for (let i = 0; i < cfg.n - 2; i++) {
      const t = convexTurn(cfg.n, path[i], path[i + 1], path[i + 2]);
      turns.push({ v: path[i + 1], t: t });
      turnAtVertex[path[i + 1]] = t;
    }

    const bgLines = [];
    if (cfg.valid) {
      cfg.paths.forEach((p, idx) => {
        if (idx === pickIdx) return;
        const polyPts = p.map(v => pts[v][0] + ',' + pts[v][1]).join(' ');
        bgLines.push('<polyline class="tc-path-ghost" points="' + polyPts + '"/>');
      });
    } else {
      for (let i = 0; i < cfg.n / 2; i++) {
        const u = i, v = i + cfg.n / 2;
        bgLines.push('<line class="km-ch-cross" x1="' + pts[u][0] + '" y1="' + pts[u][1] + '" x2="' + pts[v][0] + '" y2="' + pts[v][1] + '"/>');
      }
    }
    const mainPoly = '<polyline class="' + (cfg.valid ? 'tc-path-main' : 'tc-path-copper') + '" points="' + path.map(v => pts[v][0] + ',' + pts[v][1]).join(' ') + '"/>';
    const vNodes = pts.map((p, v) => {
      let tag = v + 'S', hi = '';
      if (v === path[0]) { tag = v + 'S'; }
      else if (v === path[path.length - 1]) { tag = v + 'E'; }
      else {
        const tr = turnAtVertex[v];
        tag = v + tr;
        hi = tr === 'L' ? ' data-hi="accent"' : ' data-hi="copper"';
      }
      return '<g class="km-v"' + hi + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="13"/><text x="' + p[0] + '" y="' + p[1] + '">' + tag + '</text></g>';
    }).join('');

    leftTitle.innerHTML = (cfg.valid ? ('Active path P' + (pickIdx + 1)) : ('Sample ' + (pickIdx + 1))) + ' &amp; interior turns';
    leftBadge.dataset.tone = cfg.valid ? 'accent' : 'copper';
    leftBadge.innerHTML = 'code = ' + turns.map(x => x.t).join(' ');
    leftSvg.innerHTML =
      '<title id="tcLeftSvgTitle">Directed spanning path ' + path.join('-') + ' on convex ' + cfg.n + '-gon with code ' + cfg.code + '</title>' +
      '<desc id="tcLeftSvgDesc">Counterclockwise ' + cfg.n + '-gon showing path ' + path.join(' to ') + ' and interior turn labels.</desc>' +
      '<polygon class="km-ring-poly" points="' + ringStr + '"/>' +
      '<g aria-hidden="true">' + bgLines.join('') + mainPoly + vNodes + '</g>';

    const totalEdges = (cfg.n * (cfg.n - 1)) / 2;
    const edgeSet = new Set();
    if (cfg.valid) {
      for (const p of cfg.paths) {
        for (let i = 0; i < p.length - 1; i++) {
          const a = Math.min(p[i], p[i + 1]), b = Math.max(p[i], p[i + 1]);
          edgeSet.add(a + '-' + b);
        }
      }
    }
    rightTitle.innerHTML = cfg.valid ? 'Edge partition &amp; turn sequence' : 'Main-diagonal parity obstruction';
    rightBadge.dataset.tone = cfg.valid ? 'accent' : 'copper';
    rightBadge.innerHTML = cfg.valid ? (edgeSet.size + ' / ' + totalEdges + ' edges disjoint') : '0 or 2 of 3 diameters';

    const rowsSvg = cfg.paths.map((p, idx) => {
      const y = 28 + idx * 33;
      const st = idx === pickIdx ? (cfg.valid ? 'ok' : 'rem') : 'tail';
      let rTag = cfg.code;
      if (!cfg.valid) {
        let diams = 0;
        for (let i = 0; i < p.length - 1; i++) {
          if (Math.abs(p[i] - p[i + 1]) === 3) diams++;
        }
        rTag = diams + ' diam';
      }
      const pfx = cfg.valid ? ('P' + (idx + 1)) : ('S' + (idx + 1));
      return '<g class="a289-row" data-state="' + st + '"><rect x="12" y="' + y + '" width="256" height="27"/><text x="20" y="' + (y + 13.5) + '" font-size="10.5">' + pfx + ': ' + p.join('→') + '</text><text class="a289-r" x="262" y="' + (y + 13.5) + '" text-anchor="end" font-size="10.5">' + rTag + '</text></g>';
    }).join('');

    const boxW = turns.length <= 4 ? 54 : 38;
    const gap = turns.length <= 4 ? 8 : 5;
    const startX = Math.round(140 - (turns.length * boxW + (turns.length - 1) * gap) / 2);
    const turnBoxes = turns.map((item, idx) => {
      const x = startX + idx * (boxW + gap);
      const st = item.t === 'L' ? 'ok' : 'bad';
      return '<g class="pc-box" data-state="' + st + '"><rect x="' + x + '" y="198" width="' + boxW + '" height="32"/><text x="' + Math.round(x + boxW / 2) + '" y="214" font-size="10.5">' + item.v + ':' + item.t + '</text></g>';
    }).join('');

    rightSvg.innerHTML =
      '<title id="tcRightSvgTitle">Path list and turn sequence for ' + cfg.code + ' on convex ' + cfg.n + '-gon</title>' +
      '<desc id="tcRightSvgDesc">Spanning paths and per-vertex Left/Right turn badges.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20" font-size="10.5">' + (cfg.valid ? (cfg.paths.length + ' spanning paths x ' + (cfg.n - 1) + ' edges = ' + totalEdges + ' edges') : 'Every LRRL path hits 0 or 2 diameters (never odd)') + '</text>' +
      '<g aria-hidden="true">' + rowsSvg + '</g>' +
      '<line class="pc-sep" x1="14" y1="170" x2="266" y2="170"/>' +
      '<text class="pc-rail-lbl" x="14" y="188" font-size="10.5">Interior turn badges (' + turns.length + ' turns)</text>' +
      '<g aria-hidden="true">' + turnBoxes + '</g>';

    stateOut.innerHTML = 'Convex ' + cfg.n + '-gon / Code ' + cfg.code + ' (' + cfg.symClass + ') : [' + path.join(', ') + ']';
    verdictOut.dataset.valid = cfg.valid ? 'true' : 'false';
    verdictOut.innerHTML = cfg.verdict;
    k1L.innerHTML = 'Turning code';
    k1V.innerHTML = cfg.code + ' (switches = ' + cfg.switches + ')';
    k2L.innerHTML = 'Edge partition';
    k2V.innerHTML = cfg.valid ? (totalEdges + ' / ' + totalEdges + ' (' + cfg.paths.length + ' paths)') : 'Unsat on K<sub>6</sub> (10/16 ok)';
    k3L.innerHTML = 'Construction';
    k3V.innerHTML = cfg.symClass;
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>' + cfg.thm + '</code>';
    detL.innerHTML = 'Convex turning-code &amp; edge-partition check';
    detV.innerHTML = cfg.det;
  }

  function renderWalshMode() {
    const cache = ensureWalshCache();
    const is8 = walshPreset === 's8';
    syncTableRow(is8 ? 8 : 7);

    presetsEl.innerHTML =
      '<button type="button" data-tc-preset="s8" aria-pressed="' + (is8 ? 'true' : 'false') + '">n = 8 witnessS8 (72 != 68)</button>' +
      '<button type="button" data-tc-preset="s7" aria-pressed="' + (!is8 ? 'true' : 'false') + '">n = 7 prefix (exact Klein-4 =)</button>';

    const pairs = is8
      ? [
          { label: 'LRLRLR (72)', code: 'LRLRLR', comp: 'RLRLRL' },
          { label: 'RLRLRL (68)', code: 'RLRLRL', comp: 'LRLRLR' },
          { label: 'LLRRLR vs RRLLRL', code: 'LLRRLR', comp: 'RRLLRL' },
          { label: 'LLLLLL vs RRRRRR', code: 'LLLLLL', comp: 'RRRRRR' }
        ]
      : [
          { label: 'LRLRL = RLRLR', code: 'LRLRL', comp: 'RLRLR' },
          { label: 'LLRRL = RRLLR', code: 'LLRRL', comp: 'RRLLR' },
          { label: 'LLLRL = RRRLR', code: 'LLLRL', comp: 'RRRLR' },
          { label: 'LLLLL = RRRRR', code: 'LLLLL', comp: 'RRRRR' }
        ];
    if (walshPick >= pairs.length) walshPick = 0;
    picksEl.innerHTML = pairs.map((p, idx) =>
      '<button type="button" class="nnm-pill tc-pill" data-tc-pick="' + idx + '" aria-pressed="' + (idx === walshPick ? 'true' : 'false') + '">' + p.label + '</button>'
    ).join('');

    const sel = pairs[walshPick];
    const data = is8 ? cache.s8 : cache.s7;
    const pts = is8 ? WITNESS_S8 : WITNESS_S8.slice(0, 7);
    const cW = data.counts[sel.code] || 0;
    const cComp = data.counts[sel.comp] || 0;
    const rev = sel.code.split('').reverse().join('');
    const revComp = sel.comp.split('').reverse().join('');
    const cRev = data.counts[rev] || 0;
    const cRevComp = data.counts[revComp] || 0;
    const samp = data.samples[sel.code] || pts.map((_, i) => i);

    const mapPt = (pt) => [34 + Math.round(pt[0] * 23.5), 210 - Math.round(pt[1] * 20.5)];
    const scr = pts.map(mapPt);
    const turnMap = Object.create(null);
    for (let i = 0; i < samp.length - 2; i++) {
      turnMap[samp[i + 1]] = orient2D(pts[samp[i]], pts[samp[i + 1]], pts[samp[i + 2]]) > 0 ? 'L' : 'R';
    }
    const polyStr = samp.map(v => scr[v][0] + ',' + scr[v][1]).join(' ');
    const nodes = scr.map((p, idx) => {
      let lbl = String(idx), hi = '';
      if (idx === samp[0]) lbl = idx + 'S';
      else if (idx === samp[samp.length - 1]) lbl = idx + 'E';
      else {
        const t = turnMap[idx];
        lbl = idx + t;
        hi = t === 'L' ? ' data-hi="accent"' : ' data-hi="copper"';
      }
      return '<g class="km-v"' + hi + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12.5"/><text x="' + p[0] + '" y="' + p[1] + '">' + lbl + '</text></g>';
    }).join('');

    leftTitle.innerHTML = (is8 ? 'witnessS8' : '7-point GP prefix') + ' sample (' + sel.code + ')';
    leftBadge.dataset.tone = cW === cComp ? 'accent' : 'copper';
    leftBadge.innerHTML = 'gpFreq = ' + cW;
    leftSvg.innerHTML =
      '<title id="tcLeftSvgTitle">General-position planar point set and sample path for ' + sel.code + '</title>' +
      '<desc id="tcLeftSvgDesc">Integer planar coordinates with sample spanning path ' + samp.join('-') + ' realizing code ' + sel.code + '.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="18">Integer GP coords: ' + (is8 ? '8 pts in [0..9]x[0..8]' : '7-pt prefix (n = 7)') + '</text>' +
      '<g aria-hidden="true"><polyline class="' + (cW === cComp ? 'tc-path-main' : 'tc-path-copper') + '" points="' + polyStr + '"/>' + nodes + '</g>';

    const kRows = [
      ['w        = ' + sel.code, cW, 'ok'],
      ['comp(w)  = ' + sel.comp, cComp, cW === cComp ? 'ok' : 'rem'],
      ['rev(w)   = ' + rev, cRev, cW === cRev ? 'ok' : 'rem'],
      ['revComp  = ' + revComp, cRevComp, 'ok']
    ].map((r, idx) => {
      const y = 30 + idx * 34;
      return '<g class="a289-row" data-state="' + r[2] + '"><rect x="12" y="' + y + '" width="256" height="28"/><text x="20" y="' + (y + 14) + '" font-size="10.5">' + r[0] + '</text><text class="a289-r" x="262" y="' + (y + 14) + '" text-anchor="end" font-size="10.5">' + r[1] + ' paths</text></g>';
    }).join('');

    rightTitle.innerHTML = 'Klein-4 orbit counts gpFreq(S, -)';
    rightBadge.dataset.tone = cW === cComp ? 'accent' : 'copper';
    rightBadge.innerHTML = cW === cComp ? (cW + ' = ' + cComp + ' (symmetric)') : (cW + ' != ' + cComp + ' (gap ' + (cW - cComp) + ')');
    rightSvg.innerHTML =
      '<title id="tcRightSvgTitle">Klein-4 turning-code frequency comparison</title>' +
      '<desc id="tcRightSvgDesc">Counts of w, comp(w), rev(w), and revComp(w) across all ' + (is8 ? '40,320' : '5,040') + ' directed spanning paths.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20" font-size="10.5">Exact count across ' + (is8 ? '8! = 40,320' : '7! = 5,040') + ' paths</text>' +
      '<g aria-hidden="true">' + kRows + '</g>' +
      '<line class="pc-sep" x1="14" y1="174" x2="266" y2="174"/>' +
      '<text class="a289-poly" x="14" y="196" font-size="10.5">revComp(w) = ' + cRevComp + ' always matches w = ' + cW + '</text>' +
      '<text class="a289-poly" x="14" y="218" font-size="10.5">' + (is8 ? 'Odd Walsh mode I = {0..5} != 0 at n = 8' : 'All odd Walsh modes vanish for n <= 7') + '</text>';

    stateOut.innerHTML = (is8 ? 'n = 8 witnessS8' : 'n = 7 GP subset') + ' / Klein-4 check on ' + sel.code + ' vs ' + sel.comp;
    verdictOut.dataset.valid = cW === cComp ? 'true' : 'false';
    verdictOut.innerHTML = cW === cComp
      ? ('gpFreq(' + sel.code + ') = gpFreq(' + sel.comp + ') = ' + cW + ' (exact equality)')
      : ('gpFreq(' + sel.code + ') = ' + cW + ' != ' + cComp + ' = gpFreq(' + sel.comp + ')');
    k1L.innerHTML = 'gpFreq(S, w)';
    k1V.innerHTML = cW + ' (' + sel.code + ')';
    k2L.innerHTML = 'gpFreq(S, comp)';
    k2V.innerHTML = cComp + ' (' + sel.comp + ')';
    k3L.innerHTML = 'Odd Walsh modes';
    k3V.innerHTML = is8 ? 'Nonzero on I = {0..5}' : 'All 0 (3 <= n <= 7)';
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>' + (is8 ? 'exists_gp_eight_zigzag_freq_ne_comp' : 'gpFreq_compCode_eq_of_le_seven') + '</code>';
    detL.innerHTML = 'Walsh&ndash;Fourier parity cancellation &amp; n = 8 threshold';
    detV.innerHTML = is8
      ? 'On <code>witnessS8</code> = [(9, 2), (3, 0), (4, 6), (6, 0), (0, 1), (2, 8), (3, 8), (2, 7)], reversing any path proves gpFreq(w) = gpFreq(revComp(w)), yet full 6-turn Walsh&ndash;Fourier index set I = {0, 1, 2, 3, 4, 5} has nonzero odd sum, splitting LRLRLR (72) from RLRLRL (68).'
      : 'For every 3 &le; n &le; 7 general-position point set, every odd-sized turn subset either omits an endpoint (killed by an endpoint swap) or is palindromic (flipped by path reversal), forcing gpFreq(S, w) = gpFreq(S, compCode w) = gpFreq(S, revCode w).';
  }

  function renderBoundsMode() {
    const info = BOUNDS_DATA[boundN] || BOUNDS_DATA[8];
    syncTableRow(info.row);
    presetsEl.innerHTML = [6, 8, 10, 14].map(v =>
      '<button type="button" data-tc-preset="b' + v + '" aria-pressed="' + (v === boundN ? 'true' : 'false') + '">n = ' + v + '</button>'
    ).join('');
    picksEl.innerHTML = '<button type="button" class="nnm-pill tc-pill" data-tc-pick="0" aria-pressed="true">5/24 four-block vs 1/2 anchor</button>';

    const wins4 = info.f4 < info.f1;
    const maxVal = Math.max(info.f1, info.f3, info.f4);
    const bars = [
      ['Thm 1.3 1-anchor (base 1.414)', info.f1, wins4 ? 'tail' : 'ok'],
      ['3-block Plucker (base 1.442)', info.f3, 'tail'],
      ['Refined 4-block (base 1.480)', info.f4, wins4 ? 'ok' : 'rem']
    ].map((b, idx) => {
      const y = 38 + idx * 54;
      const w = Math.max(18, Math.round((b[1] / maxVal) * 236));
      return '<text class="pc-rail-lbl" x="14" y="' + y + '">' + b[0] + '</text>' +
        '<g class="a289-row" data-state="' + b[2] + '"><rect x="14" y="' + (y + 8) + '" width="' + w + '" height="24"/><text x="22" y="' + (y + 20) + '">&lt;= ' + fmt(b[1]) + '</text></g>';
    }).join('');

    leftTitle.innerHTML = 'Computer-free cap at n = ' + boundN;
    leftBadge.dataset.tone = wins4 ? 'accent' : 'copper';
    leftBadge.innerHTML = wins4 ? (fmt(info.f4) + ' < ' + fmt(info.f1)) : ('1-anchor: ' + fmt(info.f1));
    leftSvg.innerHTML =
      '<title id="tcLeftSvgTitle">Computer-free upper bounds on gpFreq(S, w) at n = ' + boundN + '</title>' +
      '<desc id="tcLeftSvgDesc">Comparison of 1-anchor, 3-block, and refined 4-block upper bounds.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="18">Max paths realizing any single w at n = ' + boundN + '</text>' +
      '<g aria-hidden="true">' + bars + '</g>';

    rightTitle.innerHTML = 'Continuation survival ratios';
    rightBadge.dataset.tone = 'accent';
    rightBadge.innerHTML = '64 Fin 4 tournaments';
    rightSvg.innerHTML =
      '<title id="tcRightSvgTitle">Block continuation survival ratios from 2-anchor prefixes</title>' +
      '<desc id="tcRightSvgDesc">Survival fractions 1/2, 2/6, and 5/24 across block sizes 2, 3, and 4.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20" font-size="10.5">Block size b   continuations   base</text>' +
      '<g aria-hidden="true">' +
        '<g class="a289-row" data-state="tail"><rect x="12" y="30" width="256" height="28"/><text x="20" y="44" font-size="10.5">b = 2 (m=4) :  1 / 2</text><text class="a289-r" x="262" y="44" text-anchor="end" font-size="10.5">1.4142</text></g>' +
        '<g class="a289-row" data-state="tail"><rect x="12" y="66" width="256" height="28"/><text x="20" y="80" font-size="10.5">b = 3 (m=5) :  2 / 6  (Plucker)</text><text class="a289-r" x="262" y="80" text-anchor="end" font-size="10.5">1.4422</text></g>' +
        '<g class="a289-row" data-state="ok"><rect x="12" y="102" width="256" height="28"/><text x="20" y="116" font-size="10.5">b = 4 (m=6) :  5 / 24 (Fin 4)</text><text class="a289-r" x="262" y="116" text-anchor="end" font-size="10.5">1.4802</text></g>' +
        '<g class="a289-row" data-state="rem"><rect x="12" y="138" width="256" height="28"/><text x="20" y="152" font-size="10.5">b = 6 (comp):  61 / 720 (3,315 OT)</text><text class="a289-r" x="262" y="152" text-anchor="end" font-size="10.5">1.5089</text></g>' +
      '</g>' +
      '<line class="pc-sep" x1="14" y1="180" x2="266" y2="180"/>' +
      '<text class="a289-poly" x="14" y="202" font-size="10.5">orient2D 5-pt id =&gt; no 3-cycle in Fin 4</text>' +
      '<text class="a289-poly" x="14" y="222" font-size="10.5">4-block wins at n = 6, 8, 10 &amp; all n &gt;= 12</text>';

    stateOut.innerHTML = 'General position (n = ' + boundN + ') / Computer-free 4-block cap vs Theorem 1.3 1-anchor';
    verdictOut.dataset.valid = wins4 ? 'true' : 'false';
    verdictOut.innerHTML = '4-block: &lt;= ' + fmt(info.f4) + '  vs  1-anchor: &lt;= ' + fmt(info.f1);
    k1L.innerHTML = 'Refined 4-block';
    k1V.innerHTML = '&lt;= ' + fmt(info.f4);
    k2L.innerHTML = '1-anchor (Thm 1.3)';
    k2V.innerHTML = '&lt;= ' + fmt(info.f1);
    k3L.innerHTML = 'Computer-free base';
    k3V.innerHTML = '(24/5)<sup>1/4</sup> ~= 1.4802';
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>universal_four_block_freq_refined</code>';
    detL.innerHTML = 'Five-point Pl&uuml;cker identity &amp; 64-tournament continuation bound';
    detV.innerHTML = 'At n = ' + boundN + ', ' + (wins4
      ? ('<code>universal_four_block_freq_refined</code> caps gpFreq(S, w) &le; ' + fmt(info.f4) + ' across every general-position n-point set without order-type enumeration, below Theorem 1.3&rsquo;s 1-anchor bound ' + fmt(info.f1) + '.')
      : ('odd small n = 7 favors Theorem 1.3&rsquo;s 1-anchor bound (' + fmt(info.f1) + ') over refined 4-block (' + fmt(info.f4) + '), before (24/5)<sup>1/4</sup> overtakes &radic;2 at n = 8, 10 and every n &ge; 12.'));
  }

  function render() {
    for (const btn of root.querySelectorAll('[data-tc-mode]')) {
      btn.setAttribute('aria-pressed', btn.dataset.tcMode === mode ? 'true' : 'false');
    }
    if (mode === 'decomp') renderDecompMode();
    else if (mode === 'walsh') renderWalshMode();
    else renderBoundsMode();
  }

  root.addEventListener('click', (ev) => {
    const mBtn = ev.target.closest('[data-tc-mode]');
    if (mBtn) {
      mode = mBtn.dataset.tcMode;
      pickIdx = 0;
      walshPick = 0;
      render();
      return;
    }
    const pBtn = ev.target.closest('[data-tc-preset]');
    if (pBtn) {
      const val = pBtn.dataset.tcPreset;
      if (mode === 'decomp') { decompKey = val; pickIdx = 0; }
      else if (mode === 'walsh') { walshPreset = val; walshPick = 0; }
      else if (val.startsWith('b')) { boundN = Number(val.slice(1)); }
      render();
      return;
    }
    const kBtn = ev.target.closest('[data-tc-pick]');
    if (kBtn) {
      const idx = Number(kBtn.dataset.tcPick);
      if (mode === 'decomp') pickIdx = idx;
      else if (mode === 'walsh') walshPick = idx;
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
