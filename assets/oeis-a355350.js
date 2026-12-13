'use strict';

{
  const root = document.getElementById('a355350-workbench');
  if (root) {
    const MAX_N = 8;

    // Exact verified coefficients T_r(n, k) for r in {-2, -1, 0, 1, 2}, 0 <= k <= n <= 8
    const TABLES = {
      '-2': [
        [1],
        [0, 1],
        [0, 3, -1],
        [0, 9, -6, 2],
        [0, 22, -27, 19, -5],
        [0, 51, -98, 120, -65, 14],
        [0, 108, -315, 595, -525, 231, -42],
        [0, 221, -918, 2530, -3250, 2271, -840, 132],
        [0, 429, -2492, 9591, -16900, 16806, -9730, 3102, -429],
      ],
      '-1': [
        [1],
        [0, 1],
        [0, 3, 0],
        [0, 9, 0, 0],
        [0, 22, 0, 1, 0],
        [0, 51, 0, 12, -1, 0],
        [0, 108, 0, 85, -15, 1, 0],
        [0, 221, 0, 460, -130, 21, -1, 0],
        [0, 429, 0, 2085, -845, 246, -28, 1, 0],
      ],
      '0': [
        [1],
        [0, 1],
        [0, 3, 1],
        [0, 9, 6, 1],
        [0, 22, 27, 10, 1],
        [0, 51, 98, 66, 15, 1],
        [0, 108, 315, 340, 135, 21, 1],
        [0, 221, 918, 1495, 910, 246, 28, 1],
        [0, 429, 2492, 5838, 5070, 2086, 413, 36, 1],
      ],
      '1': [
        [1],
        [0, 1],
        [0, 3, 2],
        [0, 9, 12, 5],
        [0, 22, 54, 46, 14],
        [0, 51, 196, 282, 175, 42],
        [0, 108, 630, 1360, 1365, 666, 132],
        [0, 221, 1836, 5635, 8190, 6321, 2541, 429],
        [0, 429, 4984, 20850, 41405, 45326, 28448, 9724, 1430],
      ],
      '2': [
        [1],
        [0, 1],
        [0, 3, 3],
        [0, 9, 18, 12],
        [0, 22, 81, 109, 55],
        [0, 51, 294, 660, 671, 273],
        [0, 108, 945, 3145, 5115, 4186, 1428],
        [0, 221, 2754, 12880, 30030, 38496, 26384, 7752],
        [0, 429, 7476, 47121, 148720, 267966, 284228, 167637, 43263],
      ],
    };

    // Colored partition counts p_{3k}(m) for 1 <= k <= 8, 0 <= m <= 8
    const P3K = {
      1: [1, 3, 9, 22, 51, 108, 221, 429, 810],
      2: [1, 6, 27, 98, 315, 918, 2492, 6372, 15525],
      3: [1, 9, 54, 255, 1035, 3753, 12483, 38709, 113265],
      4: [1, 12, 90, 520, 2535, 10908, 42614, 153960, 521235],
      5: [1, 15, 135, 920, 5220, 25893, 115700, 475065, 1817910],
      6: [1, 18, 189, 1482, 9576, 53676, 269325, 1235286, 5256711],
      7: [1, 21, 252, 2233, 16170, 100926, 560945, 2837418, 13266099],
      8: [1, 24, 324, 3200, 25650, 176256, 1073720, 5930496, 30178575],
    };

    const SIGMA1 = [0, 1, 3, 4, 7, 6, 12, 8, 15];
    const SIGMA3 = [0, 1, 9, 28, 73, 126, 252, 344, 585];

    const cellOut = document.getElementById('hannaCellOut');
    const verdictOut = document.getElementById('hannaVerdictOut');
    const triHead = document.getElementById('hannaTriHead');
    const triBody = document.getElementById('hannaTriBody');
    const valLabel = document.getElementById('hannaValLabel');
    const valOut = document.getElementById('hannaValOut');
    const partLabel = document.getElementById('hannaPartLabel');
    const partOut = document.getElementById('hannaPartOut');
    const diffLabel = document.getElementById('hannaDiffLabel');
    const diffOut = document.getElementById('hannaDiffOut');
    const thmOut = document.getElementById('hannaThmOut');
    const decompOut = document.getElementById('hannaDecompOut');
    const rBtns = [...root.querySelectorAll('[data-hanna-r]')];
    const spotBtns = [...root.querySelectorAll('[data-hanna-spot]')];

    const state = { r: 0, n: 4, k: 3 };

    function fmt(num) {
      const neg = num < 0;
      const s = Math.abs(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return neg ? `-${s}` : s;
    }

    function fmtSigned(num) {
      if (num === 0) return '0';
      return num > 0 ? `+${fmt(num)}` : fmt(num);
    }

    function rTag(r) {
      if (r === 0) return 'r = 0 (OEIS A355350)';
      if (r === 1) return 'r = 1 (OEIS A355360)';
      return `r = ${r}`;
    }

    function tSymPlain(r) {
      return r === 0 ? 'T' : `T_${r}`;
    }

    function tSymHtml(r) {
      return r === 0 ? 'T' : `T<sub>${r}</sub>`;
    }

    function cellRegime(r, n, k) {
      if (k === 0) return 'boundary';
      if (k === 1 || k === 2) return 'pure';
      if (r === 0 && n === k) return 'boundary';
      const tVal = TABLES[String(r)][n][k];
      const pVal = P3K[k][n - k];
      return tVal === pVal ? 'boundary' : 'defect';
    }

    function buildGrid() {
      const rStr = String(state.r);
      const rows = TABLES[rStr];

      const ths = ['<th scope="col" class="a355350-row-hd">n / k</th>'];
      for (let k = 0; k <= MAX_N; k++) {
        let reg = '';
        if (k === 1 || k === 2) reg = ' data-col-regime="pure"';
        else if (k >= 3 && k <= 5 && state.r === 0) reg = ' data-col-regime="defect"';
        ths.push(`<th scope="col"${reg}>k=${k}</th>`);
      }
      triHead.innerHTML = `<tr>${ths.join('')}</tr>`;

      const trs = [];
      for (let n = 0; n <= MAX_N; n++) {
        const tds = [`<th scope="row" class="a355350-row-hd">n=${n}</th>`];
        for (let k = 0; k <= MAX_N; k++) {
          if (k > n) {
            tds.push('<td class="a355350-empty" aria-hidden="true"></td>');
          } else {
            const val = rows[n][k];
            const regime = cellRegime(state.r, n, k);
            const pressed = n === state.n && k === state.k;
            const label = `${tSymPlain(state.r)}(${n}, ${k}) = ${fmt(val)}`;
            tds.push(
              `<td><button type="button" class="a355350-cell" data-cell-n="${n}" data-cell-k="${k}" data-regime="${regime}" aria-pressed="${pressed}" aria-label="${label}">${fmt(val)}</button></td>`
            );
          }
        }
        trs.push(`<tr>${tds.join('')}</tr>`);
      }
      triBody.innerHTML = trs.join('');
    }

    function updateInspector() {
      const { r, n, k } = state;
      const tVal = TABLES[String(r)][n][k];
      const tPlain = tSymPlain(r);
      const tHtml = tSymHtml(r);

      cellOut.innerHTML = `${rTag(r)} / cell (n = ${n}, k = ${k}) : ${tHtml}(${n}, ${k}) = ${fmt(tVal)}`;
      valLabel.innerHTML = `Triangle entry ${tHtml}(${n}, ${k})`;
      valOut.textContent = fmt(tVal);

      if (k === 0) {
        const expected = n === 0 ? 1 : 0;
        verdictOut.dataset.valid = 'true';
        verdictOut.innerHTML = n === 0
          ? `Automatic unit constant term A<sub>${r}</sub>(0, 0) = 1`
          : `Column 0 specialization A<sub>${r}</sub>(x, 0) = 1 : ${tHtml}(${n}, 0) = 0`;
        partLabel.innerHTML = 'Column 0 baseline [x<sup>n</sup>] 1';
        partOut.textContent = String(expected);
        diffLabel.textContent = 'Difference';
        diffOut.textContent = '0 (exact match)';
        thmOut.innerHTML = r === 0
          ? '<code>hanna_series_exists_unique</code>'
          : '<code>hanna_param_series_exists_unique</code>';
        decompOut.innerHTML = n === 0
          ? `At bidegree (0, 0), pairing m with &minus;1 &minus; m leaves only m = 0: 1 &minus; A<sub>${r}</sub>(0, 0)<sup>&minus;1</sup> = 0 in &Zopf;<sup>&times;</sup> = {&plusmn;1}, forcing ${tHtml}(0, 0) = 1 without assuming normalization in <code>Challenge.lean</code>.`
          : `Setting y = 0 in x y A<sub>${r}</sub>(x, y)<sup>${r}</sup> = &sum; (&minus;1)<sup>m</sup> x<sup>m(m+1)/2</sup> A<sub>${r}</sub>(x, y)<sup>m</sup> forces A<sub>${r}</sub>(x, 0) = 1, so ${tHtml}(${n}, 0) = 0 for every n &ge; 1 (<code>colSeries_zero</code>).`;
        return;
      }

      const m = n - k;
      const colors = 3 * k;
      const pVal = P3K[k][m];

      if (k === 1) {
        verdictOut.dataset.valid = 'true';
        verdictOut.innerHTML = `Exact Column 1 match: p<sub>3</sub>(${m}) = ${fmt(pVal)} (OEIS A000716)`;
        partLabel.innerHTML = `3-colored partitions p<sub>3</sub>(${m})`;
        partOut.textContent = fmt(pVal);
        diffLabel.innerHTML = `Difference ${tHtml} - p<sub>3</sub>`;
        diffOut.textContent = '0 (exact match for all r)';
        thmOut.innerHTML = r === 0
          ? '<code>hanna_conjecture_C1</code>'
          : '<code>hanna_param_conjecture_C1</code>';
        decompOut.innerHTML = `Extracting [y<sup>1</sup>] gives J(x) A<sub>${r},1</sub>(x) = x, independent of r. Multiplying by P<sub>3</sub>(x) = J(x)<sup>&minus;1</sup> proves ${tHtml}(${n}, 1) = p<sub>3</sub>(${m}) = ${fmt(pVal)} (resolving Hanna's Conjecture C.1 at r = 0).`;
        return;
      }

      if (k === 2) {
        const scaled = (r + 1) * pVal;
        verdictOut.dataset.valid = 'true';
        verdictOut.innerHTML = r === 0
          ? `Exact Column 2 match: p<sub>6</sub>(${m}) = ${fmt(pVal)} (OEIS A023005)`
          : `Universal Column 2 scale: (r + 1) p<sub>6</sub>(${m}) = ${r + 1} x ${fmt(pVal)} = ${fmt(scaled)}`;
        partLabel.innerHTML = r === 0 ? `6-colored partitions p<sub>6</sub>(${m})` : `Scaled (r + 1) p<sub>6</sub>(${m})`;
        partOut.textContent = fmt(scaled);
        diffLabel.innerHTML = `Difference ${tHtml} - (r+1)p<sub>6</sub>`;
        diffOut.textContent = '0 (S_2 = -S_1 cancels theta)';
        thmOut.innerHTML = r === 0
          ? '<code>hanna_conjecture_C2</code>'
          : '<code>hanna_param_conjecture_C2</code>';
        const extra = r === -1
          ? ' At r = &minus;1, the factor r + 1 = 0 annihilates Column 2 identically.'
          : (r === 1 ? ' At r = 1, (r + 1) = 2 recovers the sibling OEIS A355360 Column 2 identity 2 p<sub>6</sub>(n &minus; 2).' : '');
        decompOut.innerHTML = `Because C(m, 2) &minus; C(&minus;1 &minus; m, 2) = &minus;(2m + 1), the second paired series satisfies S<sub>2</sub>(x) = &minus;J(x) with zero derivative defect, giving ${tHtml}(${n}, 2) = (${r} + 1) p<sub>6</sub>(${m}) = ${fmt(scaled)}.${extra}`;
        return;
      }

      // Columns k >= 3: compare against pure 3k-colored partitions p_{3k}(n - k)
      const diff = tVal - pVal;
      partLabel.innerHTML = `Pure partition p<sub>${colors}</sub>(${m})`;
      partOut.textContent = fmt(pVal);
      diffLabel.innerHTML = `Defect ${tHtml} - p<sub>${colors}</sub>(${m})`;

      if (r === 0 && k === 3) {
        const terms = [];
        for (let u = 1; u <= m; u++) {
          terms.push(`&sigma;<sub>1</sub>(${u}) p<sub>9</sub>(${m - u}) [${SIGMA1[u]}&times;${fmt(P3K[3][m - u])}]`);
        }
        verdictOut.dataset.valid = diff === 0 ? 'true' : 'false';
        verdictOut.innerHTML = diff === 0
          ? `Diagonal entry (n = 3, k = 3): T(3, 3) = p<sub>9</sub>(0) = 1`
          : `Quasimodular defect ${fmtSigned(diff)} above p<sub>9</sub>(${m}) = ${fmt(pVal)}`;
        diffOut.textContent = diff === 0 ? '0 (diagonal m = 0)' : `${fmtSigned(diff)} (sigma_1 tail)`;
        thmOut.innerHTML = '<code>hanna_column_3_sigma1</code>';
        decompOut.innerHTML = m === 0
          ? `Diagonal onset m = n &minus; 3 = 0: T(3, 3) = p<sub>9</sub>(0) = 1 with empty &sigma;<sub>1</sub> sum.`
          : (n === 4
              ? `Column 3 onset at r = 0: T(4, 3) = p<sub>9</sub>(1) + &sigma;<sub>1</sub>(1) p<sub>9</sub>(0) = 9 + 1 &times; 1 = 10, breaking the naive pure-power pattern A<sub>k</sub>(x) = A<sub>1</sub>(x)<sup>k</sup> (audited in <code>hanna_initial_values</code> and <code>T_four_three_ne_p9_one</code>).`
              : `Exact Column 3 convolution: T(${n}, 3) = p<sub>9</sub>(${m}) + ${terms.join(' + ')} = ${fmt(pVal)} + ${fmt(diff)} = ${fmt(tVal)}.`);
        return;
      }

      if (r === 0 && k === 4) {
        const terms = [];
        for (let u = 1; u <= m; u++) {
          terms.push(`&sigma;<sub>1</sub>(${u}) p<sub>12</sub>(${m - u}) [${SIGMA1[u]}&times;${fmt(P3K[4][m - u])}]`);
        }
        verdictOut.dataset.valid = diff === 0 ? 'true' : 'false';
        verdictOut.innerHTML = diff === 0
          ? `Diagonal entry (n = 4, k = 4): T(4, 4) = p<sub>12</sub>(0) = 1`
          : `Quasimodular defect ${fmtSigned(diff)} = 3 x ${fmt(diff / 3)} above p<sub>12</sub>(${m})`;
        diffOut.textContent = diff === 0 ? '0 (diagonal m = 0)' : `${fmtSigned(diff)} (3 * sigma_1 tail)`;
        thmOut.innerHTML = '<code>hanna_column_4_sigma1</code>';
        decompOut.innerHTML = m === 0
          ? `Diagonal onset m = n &minus; 4 = 0: T(4, 4) = p<sub>12</sub>(0) = 1 with empty &sigma;<sub>1</sub> sum.`
          : `Exact Column 4 convolution (A<sub>4</sub> = (1 + 3&Sigma;<sub>1</sub>) x<sup>4</sup> P<sub>12</sub>): T(${n}, 4) = p<sub>12</sub>(${m}) + 3(${terms.join(' + ')}) = ${fmt(pVal)} + 3 &times; ${fmt(diff / 3)} = ${fmt(tVal)}.`;
        return;
      }

      if (r === 0 && k === 5) {
        const c5Terms = [];
        for (let u = 1; u <= m; u++) {
          const c5 = ((49 - 10 * u) * SIGMA1[u] + 9 * SIGMA3[u]) / 8;
          c5Terms.push(`c<sub>5</sub>(${u}) p<sub>15</sub>(${m - u}) [${c5}&times;${fmt(P3K[5][m - u])}]`);
        }
        verdictOut.dataset.valid = diff === 0 ? 'true' : 'false';
        verdictOut.innerHTML = diff === 0
          ? `Diagonal entry (n = 5, k = 5): T(5, 5) = p<sub>15</sub>(0) = 1`
          : `Weight-4 defect ${fmtSigned(diff)} above p<sub>15</sub>(${m}) (10 * T(${n}, 5) = ${fmt(10 * tVal)})`;
        diffOut.textContent = diff === 0 ? '0 (diagonal m = 0)' : `${fmtSigned(diff)} (weight <= 4)`;
        thmOut.innerHTML = '<code>hanna_column_5_sigma1</code>';
        decompOut.innerHTML = m === 0
          ? `Diagonal onset m = n &minus; 5 = 0: 10 T(5, 5) = 10 p<sub>15</sub>(0) = 10, so T(5, 5) = 1.`
          : `Lean proves 10 T(${n}, 5) = 10 p<sub>15</sub>(${m}) + &sum;<sub>u=1..${m}</sub> ((59 + u)&sigma;<sub>1</sub>(u) + 27(&sigma;<sub>1</sub>&#8727;&sigma;<sub>1</sub>)(u)) p<sub>15</sub>(${m}&minus;u) = ${fmt(10 * tVal)}; via Corollary 4.2 (informal), T(${n}, 5) = p<sub>15</sub>(${m}) + ${c5Terms.join(' + ')} = ${fmt(tVal)}.`;
        return;
      }

      // Either r == 0 with k >= 6, or r != 0 with k >= 3
      verdictOut.dataset.valid = diff === 0 ? 'true' : 'false';
      verdictOut.innerHTML = r === 0
        ? (diff === 0 ? `Diagonal entry T(${n}, ${k}) = 1` : `Higher-column recurrence (Prop. 4.1, informal): T - p<sub>${colors}</sub>(${m}) = ${fmtSigned(diff)}`)
        : `Parameterized family (r = ${r}): ${tHtml}(${n}, ${k}) = ${fmt(tVal)} vs p<sub>${colors}</sub>(${m}) = ${fmt(pVal)}`;
      diffOut.textContent = fmtSigned(diff);
      thmOut.innerHTML = r === 0
        ? '<code>pairedBinomSeries_exists_operatorPoly</code>'
        : '<code>hanna_param_series_exists_unique</code>';
      decompOut.innerHTML = r === 0
        ? `At r = 0 and k = ${k}, Proposition 4.1 (informal, checked through n = 28, k = 6 in <code>verify/check_a355350.py</code>) determines A<sub>${k}</sub>(x) recursively from S<sub>2</sub>..S<sub>${k}</sub> in even quasimodular weight &le; ${2 * Math.floor((k - 1) / 2)}, giving T(${n}, ${k}) = ${fmt(tVal)}.`
        : `Existence and uniqueness in &Zopf;&#10214;x, y&#10215; for r = ${r} (<code>hanna_param_series_exists_unique</code>): while Columns 1 and 2 obey universal p<sub>3</sub> and (r + 1) p<sub>6</sub> laws, Column ${k} combines x y A<sub>${r}</sub><sup>${r}</sup> with the Euler-operator hierarchy to give ${tHtml}(${n}, ${k}) = ${fmt(tVal)}.`;
    }

    function syncButtons() {
      for (const b of rBtns) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.hannaR) === state.r));
      }
      for (const b of spotBtns) {
        const [sr, sn, sk] = b.dataset.hannaSpot.split(',').map(Number);
        b.setAttribute('aria-pressed', String(state.r === sr && state.n === sn && state.k === sk));
      }
      for (const cell of triBody.querySelectorAll('.a355350-cell')) {
        const cn = Number(cell.dataset.cellN);
        const ck = Number(cell.dataset.cellK);
        cell.setAttribute('aria-pressed', String(cn === state.n && ck === state.k));
      }
    }

    function render(rebuildTable = false) {
      if (rebuildTable) buildGrid();
      syncButtons();
      updateInspector();
    }

    for (const btn of rBtns) {
      btn.addEventListener('click', () => {
        state.r = Number(btn.dataset.hannaR);
        render(true);
      });
    }

    for (const btn of spotBtns) {
      btn.addEventListener('click', () => {
        const [sr, sn, sk] = btn.dataset.hannaSpot.split(',').map(Number);
        const rChanged = state.r !== sr;
        state.r = sr;
        state.n = sn;
        state.k = sk;
        render(rChanged);
      });
    }

    triBody.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.a355350-cell');
      if (!btn) return;
      state.n = Number(btn.dataset.cellN);
      state.k = Number(btn.dataset.cellK);
      render(false);
    });

    triBody.addEventListener('keydown', (ev) => {
      const btn = ev.target.closest('.a355350-cell');
      if (!btn) return;
      let n = Number(btn.dataset.cellN);
      let k = Number(btn.dataset.cellK);
      if (ev.key === 'ArrowRight') {
        if (k < n) k += 1;
        else if (n < MAX_N) { n += 1; k = 0; }
      } else if (ev.key === 'ArrowLeft') {
        if (k > 0) k -= 1;
        else if (n > 0) { n -= 1; k = n; }
      } else if (ev.key === 'ArrowDown') {
        if (n < MAX_N) n += 1;
      } else if (ev.key === 'ArrowUp') {
        if (n > 0) { n -= 1; if (k > n) k = n; }
      } else {
        return;
      }
      ev.preventDefault();
      state.n = n;
      state.k = k;
      render(false);
      const next = triBody.querySelector(`.a355350-cell[data-cell-n="${n}"][data-cell-k="${k}"]`);
      if (next) next.focus();
    });

    render(true);
  }
}
