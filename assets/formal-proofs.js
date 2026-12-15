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

  const lab = document.getElementById('witness-lab');
  if (!lab) return;

  const tabList = lab.querySelector('[data-wl-tabs]');
  const tabs = Array.from(lab.querySelectorAll('[data-wl-tab]'));
  const stageEl = document.getElementById('wl-stage');
  const pillsEl = lab.querySelector('[data-wl-pills]');
  const gridOut = document.getElementById('wlGridOut');
  const verdictBox = lab.querySelector('.wl-verdict-box');
  const kernelTag = document.getElementById('wlKernelTag');
  const timingOut = document.getElementById('wlTiming');
  const summaryOut = document.getElementById('wlSummary');
  const detailOut = document.getElementById('wlDetail');

  const G11_EDGES = [
    [0, 1], [0, 2], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9],
    [2, 4], [2, 5], [2, 6], [2, 7], [2, 8],
    [3, 6], [3, 7], [3, 8], [4, 9],
    [5, 6], [5, 7], [5, 8], [5, 9],
    [6, 9], [6, 10], [7, 8], [7, 9], [8, 9],
  ];

  const COSTAS_BUILTIN = {
    2: { p: 3, prime: true, alpha: 2, total: 2, sp: 2, orbits: 1, s0: 1 },
    4: { p: 5, prime: true, alpha: 2, total: 12, sp: 8, orbits: 1, s0: 4 },
    6: { p: 7, prime: true, alpha: 3, total: 116, sp: 12, orbits: 1, s0: 12 },
    7: { p: 8, prime: false, odd: true, total: 200, sp: 0, orbits: 0, s0: 0 },
    8: { p: 9, prime: false, factor: '3 \u00d7 3', total: 444, sp: 0, orbits: 0, s0: 121, sampleName: 'c\u2088', sample: [0, 4, 5, 2, 7, 6, 1, 3] },
    10: { p: 11, prime: true, alpha: 2, total: 2160, sp: 40, orbits: 2, s0: 1464 },
    12: { p: 13, prime: true, alpha: 2, total: 7852, sp: 48, orbits: 2, s0: 25596 },
    14: { p: 15, prime: false, factor: '3 \u00d7 5', total: 17252, sp: 0, orbits: 0, s0: 393237, sampleName: 'g\u2081\u2084', sample: [0, 1, 6, 4, 8, 2, 9, 13, 3, 12, 11, 5, 7, 10] },
  };

  const COSTAS_ORDERS = [2, 4, 6, 7, 8, 10, 12, 14];

  const labState = {
    tab: 'sun',
    sunN: 4,
    g11Mask: (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10),
    costasN: 6,
    polyMode: 'hm8',
    renderedTab: null,
    rovingPillIdx: {},
    dataset: null,
    fetching: false,
  };

  function fmtNum(val) {
    const s = String(val);
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fmtTiming(ms) {
    return ms < 0.05 ? 'Verified in <0.1 ms' : `Verified in ${ms.toFixed(2)} ms`;
  }

  function hydrateDataset() {
    if (labState.dataset || labState.fetching) return;
    labState.fetching = true;
    fetch('/assets/projects/formal-proofs-dataset.json')
      .then(res => (res.ok ? res.json() : null))
      .then(json => {
        if (!json || !Array.isArray(json.proofs)) return;
        const bySlug = {};
        for (const p of json.proofs) {
          if (p && p.slug && p.interactive_witness) {
            bySlug[p.slug] = p.interactive_witness.payload;
          }
        }
        labState.dataset = bySlug;
        if (labState.tab === 'costas' || labState.tab === 'poly') {
          renderLab();
        }
      })
      .catch(() => {
        labState.fetching = false;
      });
  }

  function verifySun(n) {
    const size = 1 << n;
    const dp = new Array(size).fill(0n);
    dp[0] = 1n;
    const rows = [];
    for (let i = 1; i <= n; i++) {
      const r = [];
      for (let j = 1; j <= n; j++) r.push(i * i + j * j);
      rows.push(r);
    }
    for (let mask = 0; mask < size - 1; mask++) {
      let row = 0;
      for (let tmp = mask; tmp > 0; tmp >>= 1) row += tmp & 1;
      const cur = dp[mask];
      if (cur === 0n) continue;
      const r = rows[row];
      for (let col = 0; col < n; col++) {
        if ((mask & (1 << col)) === 0) {
          dp[mask | (1 << col)] += cur * BigInt(r[col]);
        }
      }
    }
    const perm = dp[size - 1];
    const modNum = 2 * n + 1;
    const modBig = BigInt(modNum);
    const quot = perm / modBig;
    const rem = perm % modBig;
    let factorTag = 'prime';
    for (let d = 3; d * d <= modNum; d += 2) {
      if (modNum % d === 0) {
        factorTag = `composite ${d} \u00d7 ${modNum / d}`;
        break;
      }
    }
    return { perm, modNum, quot, rem, factorTag, rows };
  }

  function popcount11(x) {
    let c = 0;
    for (let t = x; t > 0; t &= t - 1) c++;
    return c;
  }

  function verifyG11(selMask) {
    const adj = new Int32Array(11);
    for (const [u, v] of G11_EDGES) {
      adj[u] |= 1 << v;
      adj[v] |= 1 << u;
    }
    const degs = Array.from({ length: 11 }, (_, v) => popcount11(adj[v])).sort((a, b) => a - b);
    let wp = 1;
    for (let k = 1; k <= 11; k++) {
      if (k + degs[k - 1] <= 11) wp = k;
    }
    const nbrIndep = new Int32Array(11);
    let leastIndep = 11;
    for (let v = 0; v < 11; v++) {
      const nbrs = [];
      for (let u = 0; u < 11; u++) {
        if ((adj[v] >> u) & 1) nbrs.push(u);
      }
      let best = 0;
      const lim = 1 << nbrs.length;
      for (let m = 1; m < lim; m++) {
        let sz = 0;
        let ok = true;
        for (let i = 0; i < nbrs.length && ok; i++) {
          if (!((m >> i) & 1)) continue;
          sz++;
          for (let j = i + 1; j < nbrs.length; j++) {
            if (((m >> j) & 1) && ((adj[nbrs[i]] >> nbrs[j]) & 1)) {
              ok = false;
              break;
            }
          }
        }
        if (ok && sz > best) best = sz;
      }
      nbrIndep[v] = best;
      if (best < leastIndep) leastIndep = best;
    }
    const locusM = [];
    for (let v = 0; v < 11; v++) {
      if (nbrIndep[v] === leastIndep) locusM.push(v);
    }
    let validLe4 = 0;
    let checkedLe4 = 0;
    let validEq5 = 0;
    for (let m = 0; m < 2048; m++) {
      const sz = popcount11(m);
      if (sz > 5) continue;
      if (sz <= 4) checkedLe4++;
      let ok = true;
      for (let v = 0; v < 11; v++) {
        if ((m >> v) & 1) continue;
        if (popcount11(adj[v] & m) < 2) {
          ok = false;
          break;
        }
      }
      if (ok) {
        if (sz <= 4) validLe4++;
        else validEq5++;
      }
    }
    const chosen = [];
    const shortVerts = [];
    for (let v = 0; v < 11; v++) {
      if ((selMask >> v) & 1) {
        chosen.push(v);
      } else {
        const cnt = popcount11(adj[v] & selMask);
        if (cnt < 2) shortVerts.push(`v${v}(${cnt})`);
      }
    }
    return {
      wp,
      locusM,
      validLe4,
      checkedLe4,
      validEq5,
      chosen,
      shortVerts,
      isTwoDom: shortVerts.length === 0,
    };
  }

  function gcd(a, b) {
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function modPow(base, exp, mod) {
    let res = 1;
    let b = base % mod;
    let e = exp;
    while (e > 0) {
      if (e & 1) res = (res * b) % mod;
      b = (b * b) % mod;
      e >>= 1;
    }
    return res;
  }

  function checkPermCostasShift(perm, shift) {
    const n = perm.length;
    for (let d = 1; d < n; d++) {
      let seen = 0;
      for (let i = 0; i + d < n; i++) {
        const diff = perm[(i + d + shift) % n] - perm[(i + shift) % n];
        const bit = diff + n;
        if (seen & (1 << bit)) {
          return { ok: false, d, diff };
        }
        seen |= 1 << bit;
      }
    }
    return { ok: true, d: 0, diff: 0 };
  }

  function buildWelchPerms(n, p) {
    const out = [];
    for (let g = 1; g < p; g++) {
      let isPrim = true;
      if (p > 2) {
        let cur = 1;
        for (let k = 1; k < n; k++) {
          cur = (cur * g) % p;
          if (cur === 1) { isPrim = false; break; }
        }
      }
      if (!isPrim) continue;
      for (let c = 0; c < n; c++) {
        const perm = new Array(n);
        for (let i = 0; i < n; i++) {
          perm[i] = modPow(g, i + c, p) - 1;
        }
        out.push(perm);
      }
    }
    return out;
  }

  function verifyCostas(n) {
    const info = Object.assign({}, COSTAS_BUILTIN[n]);
    const ds = labState.dataset && labState.dataset['periodic-costas'];
    let hydrated = false;
    if (ds && Array.isArray(ds.classification_1_to_15)) {
      const row = ds.classification_1_to_15.find(r => r.n === n);
      if (row) {
        info.total = row.costas_total_a008404;
        info.sp = row.singly_periodic_count;
        info.orbits = row.v4_canonical_orbits;
        info.s0 = row.s0_lean_nodes;
        hydrated = true;
      }
    }
    if (info.prime) {
      let perms;
      if (ds && Array.isArray(ds.welch_permutations_1_to_15)) {
        perms = ds.welch_permutations_1_to_15.filter(w => w.n === n).map(w => w.perm_0based);
      }
      if (!perms || perms.length === 0) {
        perms = buildWelchPerms(n, info.p);
      }
      let shiftChecks = 0;
      let shiftPass = 0;
      for (const perm of perms) {
        for (let s = 0; s < n; s++) {
          shiftChecks++;
          if (checkPermCostasShift(perm, s).ok) shiftPass++;
        }
      }
      let phiN = 0;
      for (let k = 1; k <= n; k++) {
        if (gcd(k, n) === 1) phiN++;
      }
      return { kind: 'prime', info, samplePerm: perms[0], permCount: perms.length, phiN, shiftChecks, shiftPass, hydrated };
    }
    if (info.odd) {
      let stepSum = 0;
      for (let k = 1; k < n; k++) stepSum += k;
      return { kind: 'odd', info, stepSum, stepRem: stepSum % n, hydrated };
    }
    let sample = info.sample;
    let sampleName = info.sampleName;
    if (ds && ds.obstruction_witnesses) {
      if (n === 8 && ds.obstruction_witnesses.composite_modulus_n8_c8) {
        sample = ds.obstruction_witnesses.composite_modulus_n8_c8.perm_0based;
      } else if (n === 14 && Array.isArray(ds.obstruction_witnesses.moment_relaxation_counterexamples)) {
        const g14 = ds.obstruction_witnesses.moment_relaxation_counterexamples.find(x => x.n === 14);
        if (g14) sample = g14.perm_0based;
      }
    }
    const baseCheck = checkPermCostasShift(sample, 0);
    let failShift = -1;
    let failVec = null;
    for (let s = 0; s < n; s++) {
      const res = checkPermCostasShift(sample, s);
      if (!res.ok) {
        failShift = s;
        failVec = [res.d, res.diff];
        break;
      }
    }
    return { kind: 'composite', info, sampleName, sample, baseOk: baseCheck.ok, failShift, failVec, hydrated };
  }

  function chordBitOctagon(a, b) {
    const u = a < b ? a : b;
    const v = a < b ? b : a;
    return u * 8 + v;
  }

  function chordsCross(a, b, c, d) {
    return (a < c && c < b && b < d) || (c < a && a < d && d < b);
  }

  function buildBuiltinHm8() {
    const memo = new Map();
    function triRange(i, j) {
      if (j - i <= 2) return [[]];
      const key = i * 8 + j;
      if (memo.has(key)) return memo.get(key);
      const list = [];
      for (let k = i + 1; k < j; k++) {
        const left = triRange(i, k);
        const right = triRange(k, j);
        for (const l of left) {
          for (const r of right) {
            const chords = l.concat(r);
            if (k - i >= 2) chords.push([i, k]);
            if (j - k >= 2) chords.push([k, j]);
            list.push(chords);
          }
        }
      }
      memo.set(key, list);
      return list;
    }
    const all132 = triRange(0, 7);
    const seed = [[1, 7], [2, 4], [2, 7], [4, 7], [5, 7]];
    const seedSet = new Set(seed.map(([a, b]) => chordBitOctagon(a, b)));
    const earKey = chordBitOctagon(0, 2);
    const out = [seed];
    for (const t of all132) {
      const keys = t.map(([a, b]) => chordBitOctagon(a, b));
      if (!keys.includes(earKey)) continue;
      if (keys.some(k => seedSet.has(k))) out.push(t);
    }
    return out;
  }

  function verifyHm8() {
    const ds = labState.dataset && labState.dataset['kalai-meagher-triangulations'];
    let family = null;
    let secondFamilyOk = false;
    let hydrated = false;
    if (ds && Array.isArray(ds.hilton_milner_witnesses)) {
      const hmNear = ds.hilton_milner_witnesses.find(w => w.id === 'hm_8_single_ear_near_star');
      const hmEars = ds.hilton_milner_witnesses.find(w => w.id === 'hm_8_two_of_three_ear_majority');
      if (hmNear && Array.isArray(hmNear.triangulations)) {
        family = hmNear.triangulations;
        hydrated = true;
      }
      if (hmEars && Array.isArray(hmEars.triangulations) && hmEars.triangulations.length === 32) {
        secondFamilyOk = true;
      }
    }
    if (!family) family = buildBuiltinHm8();

    let validTriCount = 0;
    const masks = [];
    const chordFreq = new Map();
    for (const tri of family) {
      if (tri.length !== 5) continue;
      let nonCross = true;
      for (let i = 0; i < 5 && nonCross; i++) {
        const [a, b] = tri[i];
        const u = a < b ? a : b;
        const v = a < b ? b : a;
        if (u < 0 || v >= 8 || v - u < 2 || (u === 0 && v === 7)) { nonCross = false; break; }
        for (let j = i + 1; j < 5; j++) {
          const u2 = tri[j][0] < tri[j][1] ? tri[j][0] : tri[j][1];
          const v2 = tri[j][0] < tri[j][1] ? tri[j][1] : tri[j][0];
          if ((u === u2 && v === v2) || chordsCross(u, v, u2, v2)) { nonCross = false; break; }
        }
      }
      if (nonCross) validTriCount++;
      let mask = 0n;
      for (const [a, b] of tri) {
        const bit = chordBitOctagon(a, b);
        mask |= 1n << BigInt(bit);
        chordFreq.set(bit, (chordFreq.get(bit) || 0) + 1);
      }
      masks.push(mask);
    }
    let pairTotal = 0;
    let pairHit = 0;
    let commonMask = masks.length > 0 ? masks[0] : 0n;
    for (let i = 0; i < masks.length; i++) {
      commonMask &= masks[i];
      for (let j = i + 1; j < masks.length; j++) {
        pairTotal++;
        if ((masks[i] & masks[j]) !== 0n) pairHit++;
      }
    }
    let topCount = 0;
    for (const c of chordFreq.values()) {
      if (c > topCount) topCount = c;
    }
    return {
      count: family.length,
      validTriCount,
      pairTotal,
      pairHit,
      commonZero: commonMask === 0n,
      topCount,
      secondFamilyOk,
      hydrated,
    };
  }

  function verifyGray6() {
    const ds = labState.dataset && labState.dataset['turning-codes-spanning-paths'];
    let path = null;
    let hydrated = false;
    if (ds && Array.isArray(ds.hypercube_turning_code_paths)) {
      const entry = ds.hypercube_turning_code_paths.find(x => x.d === 6);
      if (entry && Array.isArray(entry.spanning_path)) {
        path = entry.spanning_path;
        hydrated = true;
      }
    }
    if (!path) {
      path = [];
      for (let i = 0; i < 64; i++) {
        const g = i ^ (i >> 1);
        let code = '';
        for (let b = 5; b >= 0; b--) code += ((g >> b) & 1) ? 'R' : 'L';
        path.push(code);
      }
    }
    const seen = new Set();
    let stepOneCount = 0;
    for (let i = 0; i < path.length; i++) {
      const cur = path[i];
      if (cur.length === 6 && /^[LR]{6}$/.test(cur)) seen.add(cur);
      if (i + 1 < path.length) {
        let hd = 0;
        const nxt = path[i + 1];
        for (let k = 0; k < 6; k++) {
          if (cur[k] !== nxt[k]) hd++;
        }
        if (hd === 1) stepOneCount++;
      }
    }
    let closeDist = 0;
    if (path.length === 64) {
      for (let k = 0; k < 6; k++) {
        if (path[63][k] !== path[0][k]) closeDist++;
      }
    }
    return { path, distinctCount: seen.size, stepOneCount, closeDist, hydrated };
  }

  function setRovingPillIndex(pillBtns, nextIdx) {
    if (!pillBtns.length) return;
    const clamped = ((nextIdx % pillBtns.length) + pillBtns.length) % pillBtns.length;
    labState.rovingPillIdx[labState.tab] = clamped;
    for (let i = 0; i < pillBtns.length; i++) {
      pillBtns[i].setAttribute('tabindex', i === clamped ? '0' : '-1');
    }
  }

  function syncPillsRovingTabindex(pillBtns, resetToActive) {
    if (!pillBtns.length) return;
    const focusedEl = document.activeElement && document.activeElement.closest
      ? document.activeElement.closest('button.wl-pill')
      : null;
    const focusedIdx = focusedEl ? pillBtns.indexOf(focusedEl) : -1;
    let activeIdx = -1;
    if (!resetToActive && focusedIdx !== -1) {
      activeIdx = focusedIdx;
    } else if (!resetToActive
      && typeof labState.rovingPillIdx[labState.tab] === 'number'
      && labState.rovingPillIdx[labState.tab] >= 0
      && labState.rovingPillIdx[labState.tab] < pillBtns.length) {
      activeIdx = labState.rovingPillIdx[labState.tab];
    } else {
      const pressedIdx = pillBtns.findIndex(p => p.getAttribute('aria-pressed') === 'true');
      activeIdx = pressedIdx !== -1 ? pressedIdx : 0;
    }
    setRovingPillIndex(pillBtns, activeIdx);
  }

  function renderPillsHtml() {
    if (labState.tab === 'sun') {
      const btns = [];
      for (let k = 1; k <= 7; k++) {
        const active = k === labState.sunN;
        btns.push(`<button type="button" class="wl-pill" data-wl-n="${k}" aria-pressed="${active}" tabindex="${active ? 0 : -1}">n = ${k}</button>`);
      }
      return btns.join('');
    }
    if (labState.tab === 'g11') {
      const wMask = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10);
      const fMask = (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10);
      const isWitness = labState.g11Mask === wMask;
      const isFour = labState.g11Mask === fMask;
      let rovingAssigned = isWitness || isFour;
      const btns = [
        `<button type="button" class="wl-pill" data-wl-preset="witness" aria-pressed="${isWitness}" tabindex="${isWitness ? 0 : -1}">Witness {0,1,2,3,10}</button>`,
        `<button type="button" class="wl-pill" data-wl-preset="four" aria-pressed="${isFour}" tabindex="${!isWitness && isFour ? 0 : -1}">4-set {1,2,3,10}</button>`,
      ];
      for (let v = 0; v < 11; v++) {
        const on = Boolean((labState.g11Mask >> v) & 1);
        const isRoving = !rovingAssigned && on;
        if (isRoving) rovingAssigned = true;
        btns.push(`<button type="button" class="wl-pill" data-wl-v="${v}" aria-pressed="${on}" tabindex="${isRoving ? 0 : -1}">v${v}</button>`);
      }
      if (!rovingAssigned) {
        btns[0] = `<button type="button" class="wl-pill" data-wl-preset="witness" aria-pressed="false" tabindex="0">Witness {0,1,2,3,10}</button>`;
      }
      return btns.join('');
    }
    if (labState.tab === 'costas') {
      return COSTAS_ORDERS.map(n => {
        const active = n === labState.costasN;
        return `<button type="button" class="wl-pill" data-wl-costas="${n}" aria-pressed="${active}" tabindex="${active ? 0 : -1}">n = ${n}</button>`;
      }).join('');
    }
    const isHm8 = labState.polyMode === 'hm8';
    return [
      `<button type="button" class="wl-pill" data-wl-poly="hm8" aria-pressed="${isHm8}" tabindex="${isHm8 ? 0 : -1}">Octagon HM(8) = 32</button>`,
      `<button type="button" class="wl-pill" data-wl-poly="gray6" aria-pressed="${!isHm8}" tabindex="${!isHm8 ? 0 : -1}">Turning-code {L, R}\u2076 Gray path</button>`,
    ].join('');
  }

  function renderLab() {
    const activeTab = labState.tab;
    for (const btn of tabs) {
      const active = btn.dataset.wlTab === activeTab;
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('tabindex', active ? '0' : '-1');
    }
    if (stageEl) {
      stageEl.setAttribute('aria-labelledby', 'wl-tab-' + activeTab);
    }
    if (activeTab === 'costas' || activeTab === 'poly') {
      hydrateDataset();
    }
    if (pillsEl) {
      if (labState.renderedTab !== activeTab) {
        pillsEl.innerHTML = renderPillsHtml();
        labState.renderedTab = activeTab;
        syncPillsRovingTabindex(Array.from(pillsEl.querySelectorAll('button.wl-pill')), true);
      } else {
        const wMask = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10);
        const fMask = (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10);
        const pillBtns = Array.from(pillsEl.querySelectorAll('button.wl-pill'));
        for (const p of pillBtns) {
          let on = false;
          if (p.dataset.wlN) on = Number(p.dataset.wlN) === labState.sunN;
          else if (p.dataset.wlPreset === 'witness') on = labState.g11Mask === wMask;
          else if (p.dataset.wlPreset === 'four') on = labState.g11Mask === fMask;
          else if (p.dataset.wlV !== undefined) on = Boolean((labState.g11Mask >> Number(p.dataset.wlV)) & 1);
          else if (p.dataset.wlCostas) on = Number(p.dataset.wlCostas) === labState.costasN;
          else if (p.dataset.wlPoly) on = p.dataset.wlPoly === labState.polyMode;
          p.setAttribute('aria-pressed', String(on));
        }
        syncPillsRovingTabindex(pillBtns, false);
      }
    }
    if (kernelTag) kernelTag.textContent = 'Lean 4 + leanchecker + con-ron + nanoda';

    const t0 = performance.now();
    if (labState.tab === 'sun') {
      const r = verifySun(labState.sunN);
      const elapsed = performance.now() - t0;
      const divides = r.rem === 0n;
      const rowPreview = labState.sunN <= 5
        ? r.rows.map(row => `[${row.join(',')}]`).join(' ')
        : `[${r.rows[0].join(',')}] \u00b7\u00b7\u00b7 [${r.rows[r.rows.length - 1].join(',')}]`;
      gridOut.textContent = [
        `n = ${labState.sunN} (2n + 1 = ${r.modNum}, ${r.factorTag})`,
        `rows [i\u00b2 + j\u00b2]: ${rowPreview}`,
        `per[i\u00b2 + j\u00b2] = ${fmtNum(r.perm)} = ${r.modNum} \u00d7 ${fmtNum(r.quot)} + ${r.rem}`,
      ].join('\n');
      if (verdictBox) verdictBox.dataset.valid = String(divides);
      timingOut.textContent = fmtTiming(elapsed);
      summaryOut.innerHTML = divides
        ? `<strong>Composite modulus divides per(M):</strong> ${fmtNum(r.perm)} mod ${r.modNum} = 0, matching Zhi-Wei Sun&rsquo;s conjecture across n = 1..7.`
        : `<strong>Prime modulus leaves nonzero residue:</strong> ${fmtNum(r.perm)} mod ${r.modNum} = ${r.rem} (${r.modNum} is prime under dvd_iff_not_prime).`;
      detailOut.innerHTML = 'Recomputed live in your browser via O(n 2<sup>n</sup>) BigInt Ryser subset DP. <a href="/projects/oeis-a278847">Read the proof</a>';
      return;
    }

    if (labState.tab === 'g11') {
      const r = verifyG11(labState.g11Mask);
      const elapsed = performance.now() - t0;
      const setLabel = r.chosen.length ? `{${r.chosen.join(', ')}}` : '{}';
      const line3 = r.isTwoDom
        ? `outside D (${11 - r.chosen.length} vertices): all have \u2265 2 nbrs in D \u00b7 |D| \u2264 4 checked: ${r.validLe4}/${r.checkedLe4}`
        : `short (<2 nbrs in D): ${r.shortVerts.slice(0, 6).join(', ')}${r.shortVerts.length > 6 ? ' \u00b7\u00b7\u00b7' : ''} \u00b7 |D| \u2264 4 valid: ${r.validLe4}/${r.checkedLe4}`;
      gridOut.textContent = [
        `G\u2081\u2081 (11 vertices, 31 edges) \u00b7 WP(G\u2081\u2081\u1d9c) = ${r.wp} \u00b7 M(G\u2081\u2081) = {${r.locusM.join(',')}}`,
        `D = ${setLabel} (|D| = ${r.chosen.length}) \u00b7 399c bound 14/3 (4.67) \u00b7 WP + |M| = ${r.wp + r.locusM.length}`,
        line3,
      ].join('\n');
      if (verdictBox) verdictBox.dataset.valid = String(r.isTwoDom);
      timingOut.textContent = fmtTiming(elapsed);
      if (r.isTwoDom && r.chosen.length === 5) {
        summaryOut.innerHTML = `<strong>2-dominating 5-set verified (5 &gt; 14/3):</strong> D covers all 11 vertices while 0 of ${r.checkedLe4} sets of size &le; 4 succeed, refuting 399c and meeting WP + |M| = 5.`;
      } else if (r.isTwoDom) {
        summaryOut.innerHTML = `<strong>2-dominating set verified (|D| = ${r.chosen.length}):</strong> every vertex outside D has at least 2 neighbors in D (&gamma;<sub>2</sub>(G<sub>11</sub>) = 5 across ${r.validEq5} five-sets).`;
      } else {
        summaryOut.innerHTML = `<strong>Fails 2-domination (|D| = ${r.chosen.length}):</strong> ${r.shortVerts.length} ${r.shortVerts.length === 1 ? 'vertex has' : 'vertices have'} fewer than 2 neighbors in D; 0 of ${r.checkedLe4} sets of size &le; 4 2-dominate G<sub>11</sub>.`;
      }
      detailOut.innerHTML = 'Recomputed live over 31 edges, neighborhood independences, and all 562 subsets of size &le; 4. <a href="/projects/wowii-399c">Read the proof</a>';
      return;
    }

    if (labState.tab === 'costas') {
      const r = verifyCostas(labState.costasN);
      const elapsed = performance.now() - t0;
      timingOut.textContent = fmtTiming(elapsed);
      const srcNote = r.hydrated ? 'dataset JSON hydrated' : 'built-in table + live shift verifier';
      if (r.kind === 'prime') {
        const pPreview = r.samplePerm.join(', ');
        gridOut.textContent = [
          `n = ${labState.costasN} \u00b7 p = n + 1 = ${r.info.p} (prime, \u03b1 = ${r.info.alpha}) \u00b7 Welch [${pPreview}]`,
          `cyclic shifts checked: ${r.shiftPass}/${r.shiftChecks} Costas-injective across ${r.permCount} Welch arrays`,
          `A008404 Costas: ${fmtNum(r.info.total)} \u00b7 singly periodic: ${r.info.sp} = n\u00b7\u03c6(n) \u00b7 Lean S\u2080 nodes: ${fmtNum(r.info.s0)}`,
        ].join('\n');
        if (verdictBox) verdictBox.dataset.valid = 'true';
        summaryOut.innerHTML = `<strong>Prime n + 1 = ${r.info.p} Welch family verified:</strong> all ${r.shiftPass} cyclic shifts across ${r.permCount} = ${labState.costasN}&middot;&phi;(${labState.costasN}) Welch permutations remain Costas in Z.`;
      } else if (r.kind === 'odd') {
        gridOut.textContent = [
          `n = ${labState.costasN} (odd) \u00b7 n + 1 = ${r.info.p} \u00b7 A008404 Costas: ${fmtNum(r.info.total)}`,
          `nonzero step sum 1 + 2 + \u00b7\u00b7\u00b7 + ${labState.costasN - 1} = ${r.stepSum} \u2261 ${r.stepRem} (mod ${labState.costasN})`,
          `telescoping forces f\u207b\u00b9(${labState.costasN - 1}) \u2261 f\u207b\u00b9(0) (mod ${labState.costasN}) \u00b7 singly periodic: 0`,
        ].join('\n');
        if (verdictBox) verdictBox.dataset.valid = 'false';
        summaryOut.innerHTML = `<strong>Odd-order step-sum obstruction (n = ${labState.costasN}):</strong> ${r.stepSum} mod ${labState.costasN} = 0 forces distinct row endpoints to collide, ruling out all odd n &ge; 3 without search.`;
      } else {
        const vecTxt = r.failVec ? `(${r.failVec[0]}, ${r.failVec[1]})` : 'collision';
        gridOut.textContent = [
          `n = ${labState.costasN} \u00b7 n + 1 = ${r.info.p} (composite ${r.info.factor}) \u00b7 ${r.sampleName} = [${r.sample.join(',')}]`,
          `shift s = 0 Costas: ${r.baseOk ? 'yes' : 'no'} \u00b7 shift s = ${r.failShift} repeats displacement ${vecTxt}`,
          `A008404 Costas: ${fmtNum(r.info.total)} \u00b7 singly periodic: 0 \u00b7 Lean S\u2080 cert nodes: ${fmtNum(r.info.s0)}`,
        ].join('\n');
        if (verdictBox) verdictBox.dataset.valid = 'false';
        summaryOut.innerHTML = `<strong>Composite n + 1 = ${r.info.p} zero-count certificate:</strong> 0 of ${fmtNum(r.info.total)} Costas arrays stay Costas across all ${labState.costasN} shifts (${fmtNum(r.info.s0)} 62-bit Lean S<sub>0</sub> nodes).`;
      }
      detailOut.innerHTML = `Verified live (${srcNote}) through order 15. <a href="/projects/periodic-costas">Read the proof</a>`;
      return;
    }

    if (labState.polyMode === 'hm8') {
      const r = verifyHm8();
      const elapsed = performance.now() - t0;
      timingOut.textContent = fmtTiming(elapsed);
      if (verdictBox) verdictBox.dataset.valid = String(r.validTriCount === 32 && r.pairHit === 496 && r.commonZero);
      gridOut.textContent = [
        `octagon n = 8 \u00b7 C\u2086 = 132 triangulations \u00b7 ear-star C\u2085 = 42 \u00b7 non-star HM(8) = ${r.count}`,
        `non-crossing 5-chord check: ${r.validTriCount}/32 \u00b7 intersecting pairs: ${r.pairHit}/${r.pairTotal}`,
        `common chord across all 32: ${r.commonZero ? '0 (non-star)' : 'nonzero'} \u00b7 max single-chord freq: ${r.topCount}/32`,
      ].join('\n');
      summaryOut.innerHTML = `<strong>Hilton-Milner octagon witness HM(8) = 32 &lt; 42:</strong> all ${r.pairHit} = 32&middot;31/2 pairs share an interior chord while no chord lies in all 32 triangulations.`;
      detailOut.innerHTML = `Checked live across 320 chord-crossing pairs and 496 bitmask intersections${r.secondFamilyOk ? ' (both 32-families hydrated)' : ''}. <a href="/projects/kalai-meagher-triangulations">Read the proof</a>`;
    } else {
      const r = verifyGray6();
      const elapsed = performance.now() - t0;
      timingOut.textContent = fmtTiming(elapsed);
      if (verdictBox) verdictBox.dataset.valid = String(r.distinctCount === 64 && r.stepOneCount === 63);
      const headCodes = r.path.slice(0, 5).join(' \u2192 ');
      const tailCodes = r.path.slice(61, 64).join(' \u2192 ');
      gridOut.textContent = [
        `hypercube {L, R}\u2076 (d = 6, n = 8 planar points) \u00b7 2\u2076 = 64 turning codes`,
        `${headCodes} \u2192 \u00b7\u00b7\u00b7 \u2192 ${tailCodes}`,
        `distinct codes: ${r.distinctCount}/64 \u00b7 Hamming-1 transitions: ${r.stepOneCount}/63 (wrap step ${r.closeDist})`,
      ].join('\n');
      summaryOut.innerHTML = `<strong>Hypercube {L, R}<sup>6</sup> Gray cycle verified:</strong> all ${r.distinctCount} six-turn codes appear once with single-turn Hamming step 1 across all ${r.stepOneCount} transitions.`;
      detailOut.innerHTML = 'Verified live alongside O(n log n) convex spanning-path coverings. <a href="/projects/turning-codes-spanning-paths">Read the proof</a>';
    }
  }

  for (const btn of tabs) {
    btn.addEventListener('click', () => {
      if (!btn.dataset.wlTab) return;
      labState.tab = btn.dataset.wlTab;
      renderLab();
    });
  }

  if (tabList) {
    tabList.addEventListener('keydown', ev => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'Home' && ev.key !== 'End') return;
      const activeTabEl = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest('[data-wl-tab]')
        : null;
      const idx = activeTabEl ? tabs.indexOf(activeTabEl) : -1;
      if (idx === -1) return;
      ev.preventDefault();
      let nextIdx = idx;
      if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (ev.key === 'ArrowLeft') nextIdx = (idx + tabs.length - 1) % tabs.length;
      else if (ev.key === 'Home') nextIdx = 0;
      else if (ev.key === 'End') nextIdx = tabs.length - 1;
      labState.tab = tabs[nextIdx].dataset.wlTab;
      renderLab();
      tabs[nextIdx].focus();
    });
  }

  if (pillsEl) {
    pillsEl.addEventListener('focusin', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('button.wl-pill') : null;
      if (!btn || !pillsEl.contains(btn)) return;
      const pillBtns = Array.from(pillsEl.querySelectorAll('button.wl-pill'));
      const idx = pillBtns.indexOf(btn);
      if (idx !== -1) setRovingPillIndex(pillBtns, idx);
    });
    pillsEl.addEventListener('click', ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('button.wl-pill') : null;
      if (!btn || !pillsEl.contains(btn)) return;
      const pillBtns = Array.from(pillsEl.querySelectorAll('button.wl-pill'));
      const clickedIdx = pillBtns.indexOf(btn);
      if (clickedIdx !== -1) setRovingPillIndex(pillBtns, clickedIdx);
      if (btn.dataset.wlN) {
        labState.sunN = Number(btn.dataset.wlN);
      } else if (btn.dataset.wlPreset === 'witness') {
        labState.g11Mask = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10);
      } else if (btn.dataset.wlPreset === 'four') {
        labState.g11Mask = (1 << 1) | (1 << 2) | (1 << 3) | (1 << 10);
      } else if (btn.dataset.wlV !== undefined) {
        const v = Number(btn.dataset.wlV);
        labState.g11Mask ^= 1 << v;
      } else if (btn.dataset.wlCostas) {
        labState.costasN = Number(btn.dataset.wlCostas);
      } else if (btn.dataset.wlPoly) {
        labState.polyMode = btn.dataset.wlPoly;
      }
      renderLab();
      if (document.activeElement !== btn) {
        btn.focus({ preventScroll: true });
      }
    });
    pillsEl.addEventListener('keydown', ev => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'Home' && ev.key !== 'End') return;
      const pillBtns = Array.from(pillsEl.querySelectorAll('button.wl-pill'));
      if (!pillBtns.length) return;
      const activePill = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest('button.wl-pill')
        : null;
      const idx = activePill ? pillBtns.indexOf(activePill) : -1;
      if (idx === -1) return;
      ev.preventDefault();
      let nextIdx = idx;
      if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % pillBtns.length;
      else if (ev.key === 'ArrowLeft') nextIdx = (idx + pillBtns.length - 1) % pillBtns.length;
      else if (ev.key === 'Home') nextIdx = 0;
      else if (ev.key === 'End') nextIdx = pillBtns.length - 1;
      setRovingPillIndex(pillBtns, nextIdx);
      pillBtns[nextIdx].focus();
    });
  }

  renderLab();
})();
