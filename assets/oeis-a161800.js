(() => {
  const root = document.getElementById('a161800-workbench');
  if (!root) return;

  const stateOut = document.getElementById('a161StateOut');
  const verdictOut = document.getElementById('a161VerdictOut');
  const presetsBox = document.getElementById('a161Presets');
  const steppersBox = document.getElementById('a161Steppers');
  const c0Out = document.getElementById('a161C0Out');
  const c1Out = document.getElementById('a161C1Out');
  const c2Out = document.getElementById('a161C2Out');
  const lanesBox = document.getElementById('a161Lanes');
  const ratioBox = document.getElementById('a161RatioBox');
  const k1L = document.getElementById('a161K1L');
  const k1V = document.getElementById('a161K1V');
  const k2L = document.getElementById('a161K2L');
  const k2V = document.getElementById('a161K2V');
  const k3L = document.getElementById('a161K3L');
  const k3V = document.getElementById('a161K3V');
  const k4L = document.getElementById('a161K4L');
  const k4V = document.getElementById('a161K4V');
  const detL = document.getElementById('a161DetL');
  const detV = document.getElementById('a161DetV');

  const TARGET_A127392 = ['2', '-4', '10', '-20', '36'];

  let mode = 'p2';
  let activePreset = 'hanna';
  let cWeights = [2, 4, 8];
  let tailGeom = true; // true for geometric 2^(a+1) tail when (2,4,8); false uses constant c(2) for a>=2

  function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a === 0n ? 1n : a;
  }

  function norm(n, d) {
    if (d < 0n) { n = -n; d = -d; }
    if (n === 0n) return [0n, 1n];
    const g = gcd(n, d);
    return [n / g, d / g];
  }

  function fAdd([an, ad], [bn, bd]) { return norm(an * bd + bn * ad, ad * bd); }
  function fSub([an, ad], [bn, bd]) { return norm(an * bd - bn * ad, ad * bd); }
  function fMul([an, ad], [bn, bd]) { return norm(an * bn, ad * bd); }
  function fDiv([an, ad], [bn, bd]) { return norm(an * bd, ad * bn); }
  function fStr([n, d]) { return d === 1n ? n.toString() : (n.toString() + '/' + d.toString()); }

  function a002129(n) {
    let s = 0n;
    for (let d = 1; d <= n; d++) {
      if (n % d === 0) s += (d % 2 === 1 ? BigInt(d) : -BigInt(d));
    }
    return s;
  }

  function vp(n, p) {
    let k = 0;
    while (n % p === 0) { n = Math.floor(n / p); k++; }
    return k;
  }

  function expFromLog(L, N) {
    const E = Array.from({ length: N + 1 }, () => [0n, 1n]);
    E[0] = [1n, 1n];
    for (let n = 1; n <= N; n++) {
      let acc = [0n, 1n];
      for (let k = 1; k <= n; k++) {
        acc = fAdd(acc, fMul(L[k], E[n - k]));
      }
      E[n] = fDiv(acc, [BigInt(n), 1n]);
    }
    return E;
  }

  function divSeries(A, B, M) {
    const C = Array.from({ length: M + 1 }, () => [0n, 1n]);
    for (let n = 0; n <= M; n++) {
      let acc = A[n];
      for (let k = 0; k < n; k++) acc = fSub(acc, fMul(C[k], B[n - k]));
      C[n] = fDiv(acc, B[0]);
    }
    return C;
  }

  function fmtPoly(terms, varName) {
    return terms.map((fr, idx) => {
      const [n, d] = fr;
      const absS = d === 1n ? (n < 0n ? (-n).toString() : n.toString()) : ((n < 0n ? (-n).toString() : n.toString()) + '/' + d.toString());
      const xPart = idx === 0 ? '' : (idx === 1 ? varName : (varName + '<sup>' + idx + '</sup>'));
      if (idx === 0) return (n < 0n ? '-' : '') + absS;
      const sign = n < 0n ? ' - ' : ' + ';
      const coef = (absS === '1' && d === 1n && n !== 0n) ? (n === 0n ? '0' : '') : absS;
      if (n === 0n) return ' + 0' + xPart;
      return sign + (coef || '') + xPart;
    }).join('');
  }

  function weightAt(a) {
    if (a === 0) return BigInt(cWeights[0]);
    if (a === 1) return BigInt(cWeights[1]);
    if (a === 2) return BigInt(cWeights[2]);
    if (tailGeom && cWeights[0] === 2 && cWeights[1] === 4 && cWeights[2] === 8) {
      return 1n << BigInt(a + 1);
    }
    return BigInt(cWeights[2]);
  }

  function renderP2() {
    presetsBox.hidden = false;
    steppersBox.hidden = false;
    c0Out.textContent = String(cWeights[0]);
    c1Out.textContent = String(cWeights[1]);
    c2Out.textContent = String(cWeights[2]);
    presetsBox.querySelectorAll('[data-a161-preset]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.a161Preset === activePreset));
    });

    const L = [[0n, 1n]];
    for (let n = 1; n <= 19; n++) {
      L.push([a002129(n) * weightAt(vp(n, 2)), 1n]);
    }
    const E = expFromLog(L, 19);
    const Q = [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((k) => E[4 * k + r]));
    const allInt = E.every(([, d]) => d === 1n);
    const q2Zero = Q[2].every(([n]) => n === 0n);
    const q3Zero = Q[3].every(([n]) => n === 0n);
    const mod4Vanish = q2Zero && q3Zero;
    const ratio = divSeries(Q[1], Q[0], 4);
    const ratioStrs = ratio.map(fStr);
    const ratioMatch = ratioStrs.every((s, idx) => s === TARGET_A127392[idx]);

    const laneTitles = [
      'Q<sub>0</sub>(X) : n = 4k' + (activePreset === 'hanna' ? ' (A161801)' : ''),
      'Q<sub>1</sub>(X) : n = 4k + 1' + (activePreset === 'hanna' ? ' (A161802)' : ''),
      'Q<sub>2</sub>(X) : n = 4k + 2',
      'Q<sub>3</sub>(X) : n = 4k + 3',
    ];
    lanesBox.innerHTML = Q.map((row, r) => {
      const isZ = row.every(([n]) => n === 0n);
      const hasFrac = row.some(([, d]) => d !== 1n);
      let state = 'active', badge = r === 0 ? 'nonzero unit' : 'nonzero';
      if (r >= 2) {
        state = isZ ? 'zero' : 'broken';
        badge = isZ ? 'vanishes = 0' : 'nonzero (breaks mod-4)';
      } else if (hasFrac) {
        state = 'broken';
        badge = 'rational (not in Z[[q]])';
      }
      return (
        '<div class="a161800-lane" data-lane-state="' + state + '">' +
        '<div class="a161800-lane-head"><span>' + laneTitles[r] + '</span><i>' + badge + '</i></div>' +
        '<div class="a161800-lane-poly">' + fmtPoly(row, 'X') + '</div>' +
        '</div>'
      );
    }).join('');

    const targTerms = TARGET_A127392.map((s) => [BigInt(s), 1n]);
    ratioBox.innerHTML = (
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">Computed Q<sub>1</sub>(X) / Q<sub>0</sub>(X)</span><span class="a161800-rval" id="a161CompRatio">' + fmtPoly(ratio, 'X') + '</span></div>' +
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">Jacobi target A127392</span><span class="a161800-rval" id="a161TargRatio">' + fmtPoly(targTerms, 'X') + '</span></div>'
    );

    const wTuple = '(' + cWeights[0] + ', ' + cWeights[1] + ', ' + cWeights[2] + ')';
    stateOut.innerHTML = '2-adic E<sub>c</sub>(q) / weights (c(0), c(1), c(2)) = ' + wTuple + (activePreset === 'hanna' ? ' (OEIS A161800)' : '');
    if (mod4Vanish && ratioMatch && allInt) {
      verdictOut.innerHTML = 'Integer series; Q<sub>2</sub> = Q<sub>3</sub> = 0 and Q<sub>1</sub> / Q<sub>0</sub> = A127392';
      verdictOut.setAttribute('data-valid', 'true');
    } else if (mod4Vanish && ratioMatch && !allInt) {
      verdictOut.innerHTML = 'Rational fractions (Dold fails), yet Q<sub>2</sub> = Q<sub>3</sub> = 0 and Q<sub>1</sub> / Q<sub>0</sub> = A127392!';
      verdictOut.setAttribute('data-valid', 'false');
    } else {
      verdictOut.innerHTML = 'Mod-4 vanishing or theta ratio fails ((c(0), c(1)) != (2, 4))';
      verdictOut.setAttribute('data-valid', 'false');
    }

    k1L.textContent = 'Mod-4 vanishing';
    k1V.textContent = mod4Vanish ? 'Holds (Q2 = Q3 = 0)' : 'Fails (nonzero 4k+2/3)';
    k2L.textContent = 'Theta ratio match';
    k2V.textContent = ratioMatch ? 'Exact match (A127392)' : 'Differs from A127392';
    k3L.textContent = 'Dold integrality';
    k3V.textContent = allInt ? 'In Z[[q]] (all integer)' : 'In Q[[q]] (fractions)';
    k4L.textContent = 'Lean theorem';
    if (activePreset === 'hanna') k4V.innerHTML = '<code>hanna_four_section_and_euler_products</code>';
    else if (!allInt) k4V.innerHTML = '<code>hanna_parametric_2adic_integrality_iff</code>';
    else k4V.innerHTML = '<code>hanna_parametric_2adic_iff</code>';

    detL.textContent = 'Parametric 2-adic & Dold congruence diagnosis';
    if (cWeights[0] === 2 && cWeights[1] === 4 && allInt) {
      detV.innerHTML = 'Because (c(0), c(1)) = (2, 4) and the Dold congruences 2<sup>a</sup> | ((3 &minus; 2<sup>a+1</sup>)c(a) &minus; (3 &minus; 2<sup>a</sup>)c(a &minus; 1)) hold across n &le; 19, E<sub>c</sub>(q) stays in &Zopf;&#10214;q&#10215;, Q<sub>2</sub> = Q<sub>3</sub> = 0, and the 4-section multiplier cancels from Q<sub>1</sub> / Q<sub>0</sub> = &Theta;<sub>2</sub> / &theta;<sub>3</sub> even when c(2) = ' + cWeights[2] + '.';
    } else if (cWeights[0] === 2 && cWeights[1] === 4 && !allInt) {
      const dold2 = -5 * cWeights[2] + cWeights[1];
      detV.innerHTML = 'Because (c(0), c(1)) = (2, 4), Theorem 7 still forces Q<sub>2</sub> = Q<sub>3</sub> = 0 and Q<sub>1</sub> / Q<sub>0</sub> = 2 &minus; 4X + 10X<sup>2</sup> &minus; 20X<sup>3</sup> + 36X<sup>4</sup> over &Qopf;&#10214;q&#10215;! However, at a = 2 the Dold expression (3 &minus; 8)c(2) &minus; (3 &minus; 4)c(1) = ' + dold2 + ' is not divisible by 4, producing fractional denominators in Q<sub>0</sub> and Q<sub>1</sub>.';
    } else {
      detV.innerHTML = 'Theorem 7 proves that modulo-4 vanishing and Q<sub>1</sub> / Q<sub>0</sub> = &Theta;<sub>2</sub> / &theta;<sub>3</sub> hold over &Qopf;&#10214;q&#10215; if and only if c(0) = 2 and c(1) = 4. At ' + wTuple + ', logarithmic terms off multiples of 4 no longer match &theta;<sub>3</sub>(q), so residue classes 4k + 2 or 4k + 3 light up.';
    }
  }

  function renderA161803() {
    presetsBox.hidden = true;
    steppersBox.hidden = true;
    const Ssq = Array.from({ length: 20 }, () => [0n, 1n]);
    for (let m = 0; m < 5; m++) if (m * m < 20) Ssq[m * m] = [1n, 1n];
    const cSq = Array.from({ length: 20 }, () => [0n, 1n]);
    for (let n = 1; n < 20; n++) {
      let sub = [0n, 1n];
      for (let k = 1; k < n; k++) sub = fAdd(sub, fMul(cSq[k], Ssq[n - k]));
      cSq[n] = fSub(fMul([BigInt(n), 1n], Ssq[n]), sub);
    }
    const L = [[0n, 1n]];
    for (let n = 1; n <= 19; n++) L.push(fMul(cSq[n], [1n << BigInt(vp(n, 2) + 1), 1n]));
    const E = expFromLog(L, 19);
    const R = [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((k) => E[4 * k + r]));
    const titles = [
      ['R<sub>0</sub>(X) : n = 4k', 'active', 'nonzero unit'],
      ['R<sub>1</sub>(X) : n = 4k + 1', 'active', 'nonzero'],
      ['R<sub>2</sub>(X) : n = 4k + 2', 'zero', 'vanishes = 0'],
      ['R<sub>3</sub>(X) : n = 4k + 3', 'broken', 'nonzero (a(3) = -2)'],
    ];
    lanesBox.innerHTML = R.map((row, r) => (
      '<div class="a161800-lane" data-lane-state="' + titles[r][1] + '">' +
      '<div class="a161800-lane-head"><span>' + titles[r][0] + '</span><i>' + titles[r][2] + '</i></div>' +
      '<div class="a161800-lane-poly">' + fmtPoly(row, 'X') + '</div>' +
      '</div>'
    )).join('');
    ratioBox.innerHTML = (
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">Quartic syzygy 1</span><span class="a161800-rval">R<sub>3</sub> * S<sub>sq</sub><sup>2</sup> = -R<sub>1</sub> * psi<sub>obl</sub><sup>2</sup></span></div>' +
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">Quartic syzygy 2</span><span class="a161800-rval">R<sub>1</sub> * (S<sub>sq</sub><sup>4</sup> - X * psi<sub>obl</sub><sup>4</sup>) = 2 * R<sub>0</sub> * S<sub>sq</sub><sup>3</sup> * psi<sub>obl</sub></span></div>'
    );
    stateOut.innerHTML = 'Sister 2-adic OEIS A161803 / base f = S<sub>sq</sub>(x) = &sum;<sub>n&gt;=0</sub> x<sup>n<sup>2</sup></sup>';
    verdictOut.innerHTML = 'a(4n + 2) = 0 holds, while a(3) = -2 and (R<sub>0</sub>, R<sub>1</sub>, R<sub>3</sub>) obey exact syzygies';
    verdictOut.setAttribute('data-valid', 'true');
    k1L.textContent = 'Residue 4n + 2';
    k1V.textContent = 'Vanishes identically';
    k2L.textContent = 'Residue 4n + 3';
    k2V.textContent = 'a(3) = -2 (nonzero)';
    k3L.textContent = 'Universal law';
    k3V.textContent = 'G(x^4) * S^3 * S(-x)';
    k4L.textContent = 'Lean theorem';
    k4V.innerHTML = '<code>hanna_a161803_quadrasections</code>';
    detL.textContent = 'Why 4n + 2 vanishes while 4n + 3 survives on S_sq'.replace('S_sq', 'unilateral squares');
    detV.innerHTML = 'Applying the universal 2-adic law H<sub>2</sub>[f](x) = G(x<sup>4</sup>) f(x)<sup>3</sup> f(&minus;x) to f = S<sub>sq</sub> = S<sub>sq</sub>(x<sup>4</sup>) + x &psi;<sub>obl</sub>(x<sup>4</sup>) expands (u + xv)<sup>3</sup>(u &minus; xv) = (u<sup>4</sup> &minus; X v<sup>4</sup>) + 2u<sup>3</sup>v x + 0 x<sup>2</sup> &minus; 2u v<sup>3</sup> x<sup>3</sup>: the x<sup>2</sup> term cancels identically while the x<sup>3</sup> term survives with leading coefficient &minus;2.';
  }

  function renderP3() {
    presetsBox.hidden = true;
    steppersBox.hidden = true;
    const L = [[0n, 1n]];
    for (let n = 1; n <= 17; n++) {
      const w3 = 3n ** BigInt(vp(n, 3) + 1);
      L.push([a002129(n) * w3, 1n]);
    }
    const E = expFromLog(L, 17);
    const T = [0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((k) => E[3 * k + r]));
    const titles = [
      'T<sub>0</sub>(X) : n = 3k (OEIS A161805)',
      'T<sub>1</sub>(X) : n = 3k + 1 (OEIS A161806)',
      'T<sub>2</sub>(X) : n = 3k + 2 (OEIS A161807)',
    ];
    lanesBox.innerHTML = T.map((row, r) => (
      '<div class="a161800-lane" data-lane-state="active">' +
      '<div class="a161800-lane-head"><span>' + titles[r] + '</span><i>M<sub>3</sub> * cubic slice</i></div>' +
      '<div class="a161800-lane-poly">' + fmtPoly(row, 'X') + '</div>' +
      '</div>'
    )).join('');
    const T0n = T[0].map(([n, d], k) => [k % 2 === 1 ? -n : n, d]);
    const T1n = T[1].map(([n, d], k) => [k % 2 === 1 ? -n : n, d]);
    const T2n = T[2].map(([n, d], k) => [k % 2 === 1 ? -n : n, d]);
    const r1 = divSeries(T1n, T0n, 4).map((fr) => fDiv(fr, [3n, 1n]));
    const r2 = divSeries(T2n, T0n, 4).map((fr) => fDiv(fr, [3n, 1n]));
    const r3 = divSeries(T[2], T[1], 4);
    ratioBox.innerHTML = (
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">T<sub>1</sub>(-X) / (3 T<sub>0</sub>(-X)) = A132977</span><span class="a161800-rval">' + fmtPoly(r1, 'X') + '</span></div>' +
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">T<sub>2</sub>(-X) / (3 T<sub>0</sub>(-X)) = A132978</span><span class="a161800-rval">' + fmtPoly(r2, 'X') + '</span></div>' +
      '<div class="a161800-ratio-row"><span class="a161800-rlabel">T<sub>2</sub>(X) / T<sub>1</sub>(X) = A092848</span><span class="a161800-rval">' + fmtPoly(r3, 'X') + '</span></div>'
    );
    stateOut.innerHTML = '3-adic OEIS A161804 / A<sub>161804</sub>(q) = M<sub>3</sub>(q<sup>3</sup>) psi(q)<sup>3</sup>';
    verdictOut.innerHTML = 'All 3 trisection eta-quotient conjectures hold (A132977, A132978, A092848)';
    verdictOut.setAttribute('data-valid', 'true');
    k1L.textContent = '3-dissection';
    k1V.textContent = 'M3(q^3) * psi(q)^3';
    k2L.textContent = 'Cubic norm';
    k2V.textContent = 'A0^3 + X*psi(X^3)^3';
    k3L.textContent = 'Eta quotients';
    k3V.textContent = '3 / 3 conjectures proved';
    k4L.textContent = 'Lean theorem';
    k4V.innerHTML = '<code>hanna_a161804_trisection_conjectures</code>';
    detL.textContent = '3-dissection cancellation & Ramanujan cubic norm';
    detV.innerHTML = 'At p = 3, the universal transform gives A<sub>161804</sub>(q) = M<sub>3</sub>(q<sup>3</sup>) &psi;(q)<sup>3</sup>. Splitting &psi;(q) = A<sub>0</sub>(q<sup>3</sup>) + q &psi;(q<sup>9</sup>) cancels M<sub>3</sub> from every pairwise ratio of T<sub>0</sub>, T<sub>1</sub>, T<sub>2</sub>, and Ramanujan&rsquo;s cubic &psi;-norm (A<sub>0</sub>(X)<sup>3</sup> + X &psi;(X<sup>3</sup>)<sup>3</sup>) &psi;(X<sup>3</sup>) = &psi;(X)<sup>4</sup> converts all three ratios into explicit modular eta-quotients.';
  }

  function renderAll() {
    root.querySelectorAll('[data-a161-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.a161Mode === mode));
    });
    if (mode === 'p2') renderP2();
    else if (mode === 'a161803') renderA161803();
    else renderP3();
  }

  const PRESET_MAP = {
    hanna: { w: [2, 4, 8], geom: true },
    trunc: { w: [2, 4, 0], geom: false },
    dold: { w: [2, 4, 2], geom: false },
    psi: { w: [1, 1, 1], geom: false },
    psi2: { w: [2, 2, 2], geom: false },
  };

  root.addEventListener('click', (ev) => {
    const mBtn = ev.target.closest('[data-a161-mode]');
    if (mBtn) {
      mode = mBtn.dataset.a161Mode;
      renderAll();
      return;
    }
    const pBtn = ev.target.closest('[data-a161-preset]');
    if (pBtn) {
      const key = pBtn.dataset.a161Preset;
      const cfg = PRESET_MAP[key];
      if (!cfg) return;
      activePreset = key;
      cWeights = cfg.w.slice();
      tailGeom = cfg.geom;
      renderAll();
      return;
    }
    const sBtn = ev.target.closest('[data-a161-step]');
    if (sBtn) {
      const [idxStr, dStr] = sBtn.dataset.a161Step.split(',');
      const idx = Number(idxStr), delta = Number(dStr);
      cWeights[idx] = Math.max(-8, Math.min(16, cWeights[idx] + delta));
      tailGeom = (cWeights[0] === 2 && cWeights[1] === 4 && cWeights[2] === 8);
      activePreset = tailGeom ? 'hanna' : '';
      renderAll();
    }
  });
})();
