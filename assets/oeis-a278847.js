'use strict';

{
  const root = document.getElementById('a278847-workbench');
  if (root) {
    const formulaOut = document.getElementById('permFormulaOut');
    const verdictOut = document.getElementById('permVerdictOut');
    const matrixLabel = document.getElementById('permMatrixLabel');
    const matrixTable = document.getElementById('permMatrixTable');
    const valOut = document.getElementById('permValOut');
    const modOut = document.getElementById('permModOut');
    const resOut = document.getElementById('permResOut');
    const noteOut = document.getElementById('permNoteOut');
    const seqBody = document.getElementById('permSeqBody');
    const presetBtns = [...root.querySelectorAll('[data-perm-preset]')];
    const orderBtns = [...root.querySelectorAll('[data-perm-n]')];

    const PRESETS = {
      sun: {
        html: 'i<sup>2</sup> + j<sup>2</sup>',
        exp: 2n,
        d: 1n,
        covered: true,
        describe: 'OEIS A278847 (2r = 2, d = 1): covered by conjecture_1 and dvd_iff_not_prime.',
      },
      fourth: {
        html: 'i<sup>4</sup> + 2j<sup>4</sup>',
        exp: 4n,
        d: 2n,
        covered: true,
        describe: 'Even-power generalization (2r = 4, d = 2): every composite 2n + 1 divides per(M).',
      },
      diff: {
        html: 'i<sup>2</sup> - j<sup>2</sup>',
        exp: 2n,
        d: -1n,
        covered: true,
        describe: 'Signed weight (2r = 2, d = -1): covered by evenPowMatrix_permanent_dvd_of_composite.',
      },
      odd: {
        html: 'i + j',
        exp: 1n,
        d: 1n,
        covered: false,
        describe: 'Boundary counterexample (odd exponent k = 1, d = 1): fails at composite m = 9 (12,052 = 9 \u00d7 1,339 + 1).',
      },
      zero: {
        html: '1 + 1',
        exp: 0n,
        d: 1n,
        covered: false,
        describe: 'Boundary counterexample (zero exponent 2r = 0, d = 1): fails at composite m = 9 (384 = 9 \u00d7 42 + 6).',
      },
    };

    const MOD_INFO = {
      0: { m: 1n, typeHtml: 'unit', composite: false },
      1: { m: 3n, typeHtml: 'prime', composite: false },
      2: { m: 5n, typeHtml: 'prime', composite: false },
      3: { m: 7n, typeHtml: 'prime', composite: false },
      4: { m: 9n, typeHtml: 'composite, 3<sup>2</sup>', composite: true },
      5: { m: 11n, typeHtml: 'prime', composite: false },
      6: { m: 13n, typeHtml: 'prime', composite: false },
      7: { m: 15n, typeHtml: 'composite, 3 x 5', composite: true },
    };

    const state = { preset: 'sun', n: 4 };

    function entryAt(presetKey, i, j) {
      const p = PRESETS[presetKey];
      const bi = BigInt(i) ** p.exp;
      const bj = BigInt(j) ** p.exp;
      return bi + p.d * bj;
    }

    // Exact BigInt permanent via subset dynamic programming O(n * 2^n)
    function permanent(presetKey, n) {
      if (n === 0) return 1n;
      const size = 1 << n;
      const dp = Array(size).fill(0n);
      dp[0] = 1n;
      for (let mask = 0; mask < size - 1; mask++) {
        let row = 0;
        let tmp = mask;
        while (tmp) { row += tmp & 1; tmp >>= 1; }
        const cur = dp[mask];
        if (cur === 0n) continue;
        for (let col = 0; col < n; col++) {
          if ((mask & (1 << col)) === 0) {
            dp[mask | (1 << col)] += cur * entryAt(presetKey, row + 1, col + 1);
          }
        }
      }
      return dp[size - 1];
    }

    function modNonNeg(val, m) {
      return ((val % m) + m) % m;
    }

    function fmtBig(val) {
      const neg = val < 0n;
      const s = (neg ? -val : val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return neg ? `-${s}` : s;
    }

    function render() {
      const p = PRESETS[state.preset];
      const n = state.n;
      const info = MOD_INFO[n];
      const perm = permanent(state.preset, n);
      const rem = modNonNeg(perm, info.m);
      const divides = rem === 0n;

      const rangeSub = n === 0 ? '0x0' : `1..${n}`;
      formulaOut.innerHTML = `M = [${p.html}]<sub>${rangeSub}</sub> / modulus 2n + 1 = ${info.m} (${info.typeHtml})`;
      verdictOut.dataset.valid = String(divides);
      verdictOut.textContent = divides
        ? `per(M) = ${fmtBig(perm)} : 0 mod ${info.m} (divisible)`
        : `per(M) = ${fmtBig(perm)} : ${rem} mod ${info.m} (nonzero residue)`;

      matrixLabel.innerHTML = `${n} x ${n} matrix entries M<sub>i,j</sub>`;
      if (n === 0) {
        matrixTable.innerHTML = '<thead><tr><th scope="col">Matrix</th></tr></thead><tbody><tr><td class="a278847-empty">0 x 0 empty matrix (per = 1)</td></tr></tbody>';
      } else {
        const headCells = ['<th scope="col">i / j</th>'];
        for (let j = 1; j <= n; j++) headCells.push(`<th scope="col">j=${j}</th>`);
        const rowsHtml = [];
        for (let i = 1; i <= n; i++) {
          const cells = [`<th scope="row">i=${i}</th>`];
          for (let j = 1; j <= n; j++) {
            cells.push(`<td>${entryAt(state.preset, i, j).toString()}</td>`);
          }
          rowsHtml.push(`<tr>${cells.join('')}</tr>`);
        }
        matrixTable.innerHTML = `<thead><tr>${headCells.join('')}</tr></thead><tbody>${rowsHtml.join('')}</tbody>`;
      }

      valOut.textContent = fmtBig(perm);
      modOut.innerHTML = `${info.m} (${info.typeHtml})`;
      resOut.textContent = divides
        ? `0 (${info.m} divides per(M))`
        : `${rem} (${info.m} does not divide per(M))`;

      if (state.preset === 'sun' && n === 4) {
        noteOut.textContent = 'Smallest composite modulus (n = 4, m = 9): 620,964 = 9 \u00d7 68,996, while 620,964 \u2261 18 (mod 81).';
      } else if (!p.covered && n === 4) {
        noteOut.textContent = p.describe;
      } else if (info.composite && p.covered) {
        noteOut.textContent = `Composite modulus 2n + 1 = ${info.m}: divisible by ${info.m} under Theorem 1.1.`;
      } else {
        noteOut.textContent = p.describe;
      }

      const seqRows = [];
      for (let k = 0; k <= 7; k++) {
        const mi = MOD_INFO[k];
        const pk = permanent(state.preset, k);
        const rk = modNonNeg(pk, mi.m);
        const curAttr = k === n ? ' data-current="true"' : '';
        seqRows.push(
          `<tr data-seq-n="${k}"${curAttr}><td>${k}</td><td>${mi.m}</td><td>${mi.typeHtml}</td><td>${fmtBig(pk)}</td><td>${rk}</td></tr>`
        );
      }
      seqBody.innerHTML = seqRows.join('');

      for (const b of presetBtns) {
        b.setAttribute('aria-pressed', String(b.dataset.permPreset === state.preset));
      }
      for (const b of orderBtns) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.permN) === state.n));
      }
    }

    for (const btn of presetBtns) {
      btn.addEventListener('click', () => {
        state.preset = btn.dataset.permPreset;
        if ((state.preset === 'odd' || state.preset === 'zero') && state.n !== 4) {
          state.n = 4;
        }
        render();
      });
    }

    for (const btn of orderBtns) {
      btn.addEventListener('click', () => {
        state.n = Number(btn.dataset.permN);
        render();
      });
    }

    render();
  }
}
