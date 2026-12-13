(() => {
  const root = document.getElementById('sr-workbench');
  if (!root) return;

  const stateOut = document.getElementById('srStateOut');
  const verdictOut = document.getElementById('srVerdictOut');
  const votersBox = document.getElementById('srVoters');
  const patHead = document.getElementById('srPatternsHead');
  const patGrid = document.getElementById('srPatternGrid');
  const profInner = document.getElementById('srProfileInner');
  const c1L = document.getElementById('srC1L');
  const c1V = document.getElementById('srC1V');
  const c2L = document.getElementById('srC2L');
  const c2V = document.getElementById('srC2V');
  const c3L = document.getElementById('srC3L');
  const c3V = document.getElementById('srC3V');
  const c4L = document.getElementById('srC4L');
  const c4V = document.getElementById('srC4V');
  const detL = document.getElementById('srDetL');
  const detV = document.getElementById('srDetV');

  const RULES = {
    plur3: { label: 'Plurality (m = 3, k = 1)', kind: 'kapp', m: 3, k: 1, ns: [1, 2, 3, 4, 5, 6] },
    half4: { label: 'Half-approval (m = 4, k = 2)', kind: 'kapp', m: 4, k: 2, ns: [1, 2, 3, 4, 5, 6] },
    plur4: { label: 'Plurality (m = 4, k = 1)', kind: 'kapp', m: 4, k: 1, ns: [1, 2, 3, 4, 6, 8, 12] },
    veto4: { label: 'Veto (m = 4, k = 3)', kind: 'kapp', m: 4, k: 3, ns: [1, 2, 3, 4, 6, 8, 12] },
    bw4: { label: 'Best-worst (0, 1, 1, 2) (m = 4)', kind: 'bw', m: 4, k: 0, ns: [1, 2, 3, 4, 5, 6] },
  };

  let ruleKey = 'plur3';
  let curN = 3;
  let curPatKey = '1,2';

  function compositions(m) {
    const out = [];
    function build(rem, cur) {
      if (rem === 0) { out.push(cur.slice()); return; }
      for (let x = rem; x >= 1; x--) {
        cur.push(x);
        build(rem - x, cur);
        cur.pop();
      }
    }
    build(m, []);
    // Sort by number of levels ascending, then lexicographically
    out.sort((a, b) => (a.length - b.length) || a.join(',').localeCompare(b.join(',')));
    return out;
  }

  function solveKApp(n, m, k, L) {
    const T = L.length;
    const target = n * k;
    let found = null;
    function dfs(idx, lo, sumSoFar, acc) {
      if (found) return;
      if (idx === T) {
        if (sumSoFar === target) found = acc.slice();
        return;
      }
      const remLevels = T - 1 - idx;
      for (let c = lo; c <= n - remLevels; c++) {
        const nextSum = sumSoFar + L[idx] * c;
        if (nextSum > target) break;
        acc.push(c);
        dfs(idx + 1, c + 1, nextSum, acc);
        acc.pop();
      }
    }
    dfs(0, 0, 0, []);
    if (!found) return null;
    // Cyclic modular interval ballot matrix (n x m)
    const altScores = [];
    L.forEach((len, tierIdx) => {
      for (let r = 0; r < len; r++) altScores.push(found[tierIdx]);
    });
    const mat = Array.from({ length: n }, () => Array(m).fill(0));
    let cursor = 0;
    for (let j = 0; j < m; j++) {
      for (let step = 0; step < altScores[j]; step++) {
        mat[(cursor + step) % n][j] = 1;
      }
      cursor += altScores[j];
    }
    return { c: found, altScores, mat };
  }

  function solveBW(n, m, L) {
    if (n === 1) {
      if (L.length === 3 && L[0] === 1 && L[1] === m - 2 && L[2] === 1) {
        const row = Array(m).fill(1);
        row[0] = 0;
        row[m - 1] = 2;
        return { c: [-1, 0, 1], altScores: row.slice(), mat: [row], arcs: [[0, m - 1]] };
      }
      return null;
    }
    const T = L.length;
    let found = null;
    function dfs(idx, lo, sumAll, sumPos, acc) {
      if (found) return;
      if (idx === T) {
        if (sumAll === 0 && sumPos <= n) found = acc.slice();
        return;
      }
      const remLevels = T - 1 - idx;
      for (let c = lo; c <= n - remLevels; c++) {
        const nextPos = sumPos + L[idx] * Math.max(c, 0);
        if (nextPos > n) break;
        acc.push(c);
        dfs(idx + 1, c + 1, sumAll + L[idx] * c, nextPos, acc);
        acc.pop();
      }
    }
    dfs(0, -n, 0, 0, []);
    if (!found) return null;
    const net = [];
    L.forEach((len, tierIdx) => {
      for (let r = 0; r < len; r++) net.push(found[tierIdx]);
    });
    const negs = [], poss = [];
    net.forEach((d, j) => {
      for (let r = 0; r < -d; r++) negs.push(j);
      for (let r = 0; r < d; r++) poss.push(j);
    });
    const arcs = negs.map((u, idx) => [u, poss[idx]]);
    let rem = n - arcs.length;
    if (rem === 1) {
      const [u0, w0] = arcs[0];
      let z = 0;
      while (z === u0 || z === w0) z++;
      arcs.splice(0, 1, [u0, z], [z, w0]);
      rem = 0;
    }
    if (rem % 2 === 1) {
      arcs.push([0, 1], [1, 2], [2, 0]);
      rem -= 3;
    }
    while (rem > 0) {
      arcs.push([0, 1], [1, 0]);
      rem -= 2;
    }
    const mat = arcs.map(([bot, top]) => {
      const row = Array(m).fill(1);
      row[bot] = 0;
      row[top] = 2;
      return row;
    });
    const altScores = net.map((d) => n + d);
    return { c: found, altScores, mat, arcs };
  }

  function altName(j) {
    return String.fromCharCode(65 + j);
  }

  function rankingString(L) {
    const groups = [];
    let idx = 0;
    L.forEach((sz) => {
      const names = [];
      for (let r = 0; r < sz; r++) names.push(altName(idx++));
      groups.push(names.join(' ~ '));
    });
    return groups.join(' < ');
  }

  function render() {
    const r = RULES[ruleKey];
    const m = r.m;
    const pats = compositions(m);
    if (!pats.some((p) => p.join(',') === curPatKey)) {
      curPatKey = pats[1] ? pats[1].join(',') : pats[0].join(',');
    }
    const L = curPatKey.split(',').map(Number);

    root.querySelectorAll('[data-sr-rule]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.srRule === ruleKey));
    });

    votersBox.innerHTML = r.ns.map((nVal) => (
      '<button type="button" data-sr-n="' + nVal + '" aria-pressed="' + (nVal === curN) + '">n=' + nVal + '</button>'
    )).join('');

    const solvedMap = new Map();
    let attCount = 0;
    pats.forEach((p) => {
      const key = p.join(',');
      const sol = r.kind === 'kapp' ? solveKApp(curN, m, r.k, p) : solveBW(curN, m, p);
      solvedMap.set(key, sol);
      if (sol) attCount++;
    });

    patHead.textContent = 'Weak-order patterns L on m = ' + m + ' alternatives (' + attCount + ' of ' + pats.length + ' attainable at n = ' + curN + '):';
    patGrid.innerHTML = pats.map((p) => {
      const key = p.join(',');
      const ok = Boolean(solvedMap.get(key));
      return '<button type="button" class="sr-chip" data-sr-pat="' + key + '" data-att="' + ok + '" aria-pressed="' + (key === curPatKey) + '"><span>[' + p.join(', ') + ']</span><i>' + (ok ? 'ok' : 'no') + '</i></button>';
    }).join('');

    const sol = solvedMap.get(curPatKey);
    const patLabel = '[' + L.join(', ') + ']';
    stateOut.textContent = r.label + ' / n = ' + curN + ' voter' + (curN === 1 ? '' : 's') + ' / pattern L = ' + patLabel;

    if (sol) {
      verdictOut.textContent = 'Attainable (' + attCount + ' of ' + pats.length + ' patterns occur at n = ' + curN + ')';
      verdictOut.setAttribute('data-valid', 'true');
      const headers = Array.from({ length: m }, (_, j) => '<th scope="col">Alt ' + altName(j) + '</th>').join('');
      const rowsHtml = sol.mat.map((row, vIdx) => {
        const cells = row.map((val) => '<td data-pts="' + val + '">' + (r.kind === 'kapp' ? (val ? '+1' : '0') : String(val)) + '</td>').join('');
        const extra = r.kind === 'kapp'
          ? ('approves {' + row.map((v, j) => (v ? altName(j) : '')).filter(Boolean).join(', ') + '}')
          : ('arc ' + altName(sol.arcs[vIdx][0]) + ' (-1) to ' + altName(sol.arcs[vIdx][1]) + ' (+1)');
        return '<tr><td>v' + (vIdx + 1) + '</td>' + cells + '<td class="sr-row-note">' + extra + '</td></tr>';
      }).join('');
      const sumCells = sol.altScores.map((sc) => '<td>' + sc + '</td>').join('');
      profInner.className = 'sr-matrix-holder';
      profInner.innerHTML = (
        '<table class="a278847-strip sr-ballot-table" aria-label="Constructed n-voter ballot matrix">' +
        '<thead><tr><th scope="col">Voter</th>' + headers + '<th scope="col">Ballot action</th></tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
        '<tfoot><tr class="sr-sum-row"><td>Total</td>' + sumCells + '<td class="sr-row-note">' + rankingString(L) + '</td></tr></tfoot>' +
        '</table>'
      );
    } else {
      verdictOut.textContent = 'Blocked at n = ' + curN + ' (' + attCount + ' of ' + pats.length + ' patterns occur)';
      verdictOut.setAttribute('data-valid', 'false');
      profInner.className = 'sr-blocked-box';
      if (r.kind === 'kapp') {
        profInner.innerHTML = 'No strictly increasing integers 0 &lt;= c<sub>0</sub> &lt; ... &lt; c<sub>' + (L.length - 1) + '</sub> &lt;= ' + curN + ' satisfy &sum; m<sub>i</sub> c<sub>i</sub> = n*k = ' + (curN * r.k) + ' for L = ' + patLabel + '. Try another voter count n above to compare.';
      } else if (curN === 1) {
        profInner.innerHTML = 'At n = 1 under (0, 1, ..., 1, 2), one voter awards 0 to bottom, 2 to top, and 1 to the middle m - 2 alternatives, so [1, ' + (m - 2) + ', 1] is the sole attainable pattern.';
      } else {
        profInner.innerHTML = 'No strictly increasing centered integers -' + curN + ' &lt;= c<sub>0</sub> &lt; ... &lt; c<sub>' + (L.length - 1) + '</sub> &lt;= ' + curN + ' satisfy &sum; m<sub>i</sub> c<sub>i</sub> = 0 and &sum; m<sub>i</sub> max(c<sub>i</sub>, 0) &lt;= ' + curN + ' for L = ' + patLabel + '.';
      }
    }

    c1L.textContent = 'Selected pattern';
    if (sol) {
      const cTag = r.kind === 'kapp' ? ('c = (' + sol.c.join(', ') + ')') : ('centered c = (' + sol.c.join(', ') + ')');
      c1V.textContent = patLabel + ' : ' + cTag;
    } else {
      c1V.textContent = patLabel + ' (blocked at n = ' + curN + ')';
    }

    if (r.kind === 'kapp') {
      const kstar = Math.min(r.k, m - r.k);
      const nStrict = Math.ceil((m * (m - 1)) / (2 * kstar));
      let nUniv = Math.ceil((m * (m - 1)) / kstar);
      while ((nUniv * r.k) % m !== 0) nUniv++;
      c2L.textContent = 'Strict threshold';
      c2V.textContent = 'n >= ' + nStrict + (curN >= nStrict ? ' (met)' : ' (short)');
      c3L.textContent = 'Universal n';
      c3V.textContent = 'm | nk, n >= ' + nUniv + (((curN * r.k) % m === 0 && curN >= nUniv) ? ' (met)' : '');
      if (L.length === 2 && L[0] === 1 && L[1] === m - 1) {
        c4L.textContent = 'Lean theorem';
        c4V.innerHTML = '<code>kApproval_twoLevel_one_pred_iff</code>';
        detL.textContent = 'Two-level non-monotonicity & parity check';
        detV.innerHTML = 'Pattern [1, ' + (m - 1) + '] occurs iff floor(nk / m) + 1 &le; floor(nk / (m &minus; 1)): here floor(' + (curN * r.k) + '/' + m + ') + 1 = ' + (Math.floor((curN * r.k) / m) + 1) + ' versus floor(' + (curN * r.k) + '/' + (m - 1) + ') = ' + Math.floor((curN * r.k) / (m - 1)) + '. Under plurality at m = 3, [1, 2] holds at n = 2, fails at the Frobenius obstruction n = 3 = m(m &minus; 2), and holds again for all n &ge; 4.';
      } else if (L.length === m) {
        c4L.textContent = 'Lean theorem';
        c4V.innerHTML = '<code>kApproval_strictOrder_iff</code>';
        detL.textContent = 'Strict ranking capacity check';
        detV.innerHTML = 'Strict linear order ' + patLabel + ' requires m(m &minus; 1) = ' + (m * (m - 1)) + ' &le; 2n min(k, m &minus; k) = ' + (2 * curN * kstar) + '. When met, contiguous intervals of lengths c<sub>0</sub> &lt; &hellip; &lt; c<sub>' + (m - 1) + '</sub> wrap modulo n so each voter approves k = ' + r.k + ' distinct alternatives.';
      } else {
        c4L.textContent = 'Lean theorem';
        c4V.innerHTML = r.k > m / 2 ? '<code>kApproval_duality_iff</code>' : '<code>kApproval_attainable_iff</code>';
        detL.textContent = 'Cyclic modular (0, 1)-ballot realization';
        detV.innerHTML = 'Pattern ' + patLabel + ' occurs iff strictly increasing 0 &le; c<sub>0</sub> &lt; &hellip; &lt; c<sub>' + (L.length - 1) + '</sub> &le; ' + curN + ' satisfy &sum; m<sub>i</sub> c<sub>i</sub> = nk = ' + (curN * r.k) + '. Laying out contiguous intervals of lengths c<sub>i</sub> modulo n produces an n &times; m ballot matrix with uniform row sums k = ' + r.k + ' without network flows.';
      }
    } else {
      const q = Math.floor(m / 2);
      const nStrict = (q * (q + 1)) / 2;
      c2L.textContent = 'Strict threshold';
      c2V.textContent = 'n >= ' + nStrict + (curN >= nStrict ? ' (met)' : ' (short)');
      c3L.textContent = 'Computed universal';
      c3V.innerHTML = 'n &gt;= 3 at m = 4 (suff. floor(m<sup>2</sup>/4) = 4)';
      c4L.textContent = 'Lean theorem';
      c4V.innerHTML = curN === 1 ? '<code>pluralityWithVeto_attainable_one_iff</code>' : (L.length === m ? '<code>pluralityWithVeto_strictOrder_iff</code>' : '<code>pluralityWithVeto_attainable_iff</code>');
      detL.textContent = 'Centered zero-sum & directed ballot-arc decomposition';
      detV.innerHTML = 'Subtracting 1 from (0, 1, &hellip;, 1, 2) turns each ballot into a directed arc from its bottom choice (&minus;1) to its top choice (+1). For n &ge; 2, L occurs iff centered integers &minus;n &le; c<sub>0</sub> &lt; &hellip; &lt; c<sub>' + (L.length - 1) + '</sub> &le; n sum to 0 with positive part K &le; n; remaining n &minus; K ballots pad in neutral 2-/3-cycles (or subdivide one arc when n &minus; K = 1).';
    }
  }

  root.addEventListener('click', (ev) => {
    const rBtn = ev.target.closest('[data-sr-rule]');
    if (rBtn) {
      ruleKey = rBtn.dataset.srRule;
      const ns = RULES[ruleKey].ns;
      if (!ns.includes(curN)) curN = ns[2] || ns[0];
      render();
      return;
    }
    const nBtn = ev.target.closest('[data-sr-n]');
    if (nBtn) {
      curN = Number(nBtn.dataset.srN);
      render();
      const next = votersBox.querySelector('[data-sr-n="' + curN + '"]');
      if (next) next.focus();
      return;
    }
    const pBtn = ev.target.closest('[data-sr-pat]');
    if (pBtn) {
      curPatKey = pBtn.dataset.srPat;
      render();
      const next = patGrid.querySelector('[data-sr-pat="' + curPatKey + '"]');
      if (next) next.focus();
    }
  });
})();
