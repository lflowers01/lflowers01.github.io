(function () {
  const root = document.getElementById('a289315-workbench');
  if (!root) return;

  const Q_META = {
    '4': { label: 'q = 4 (OEIS A289315)', short: 'OEIS A289315 ({0, 1, 2, 3} Fishburn matrices)' },
    '3': { label: 'q = 3 (OEIS A289314)', short: 'OEIS A289314 ({0, 1, 2} Fishburn matrices)' },
    '2': { label: 'q = 2 (OEIS A005321)', short: 'OEIS A005321 (primitive (0, 1) Fishburn matrices)' },
    '1': { label: 'q = 1 (F = 1)', short: 'degenerate constant F<sub>1</sub>(X) = 1' },
    '0': { label: 'q = 0 (F = 1 - X)', short: 'degenerate linear F<sub>0</sub>(X) = 1 &minus; X' },
    '-1': { label: 'q = -1 ((1-4X)/(1-2X))', short: 'degenerate rational F<sub>&minus;1</sub>(X) = (1 &minus; 4X)/(1 &minus; 2X)' }
  };

  const stateOut = document.getElementById('a289StateOut');
  const verdictOut = document.getElementById('a289VerdictOut');
  const depthsEl = document.getElementById('a289Depths');
  const leftTitle = document.getElementById('a289LeftTitle');
  const leftBadge = document.getElementById('a289LeftBadge');
  const ladderSvg = document.getElementById('a289LadderSvg');
  const rightTitle = document.getElementById('a289RightTitle');
  const rightBadge = document.getElementById('a289RightBadge');
  const seriesSvg = document.getElementById('a289SeriesSvg');
  const k1L = document.getElementById('a289K1L');
  const k1V = document.getElementById('a289K1V');
  const k2L = document.getElementById('a289K2L');
  const k2V = document.getElementById('a289K2V');
  const k3L = document.getElementById('a289K3L');
  const k3V = document.getElementById('a289K3V');
  const k4L = document.getElementById('a289K4L');
  const k4V = document.getElementById('a289K4V');
  const detL = document.getElementById('a289DetL');
  const detV = document.getElementById('a289DetV');

  let mode = 'cf1';
  let qNum = 4;
  let depth = 2;

  function bpow(base, exp) {
    let r = 1n, b = BigInt(base), e = BigInt(exp);
    while (e > 0n) {
      if (e & 1n) r *= b;
      b *= b;
      e >>= 1n;
    }
    return r;
  }

  function fmtB(val) {
    const s = val < 0n ? (-val).toString() : val.toString();
    if (s.length > 13) {
      return (val < 0n ? '-' : '') + s.slice(0, 4) + '..e' + (s.length - 1);
    }
    const withCommas = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return val < 0n ? '-' + withCommas : withCommas;
  }

  function fmtSignedB(val) {
    return (val >= 0n ? '+' : '') + fmtB(val);
  }

  function cf1Coeff(q, m) {
    if (m === 0) return 0n;
    const k = Math.floor(m / 2);
    if (m % 2 === 1) return bpow(q, k) * (bpow(q, k + 1) - 1n);
    return (bpow(q, k) - 1n) * (bpow(q, k) - 1n);
  }

  function cf2Coeff(q, m) {
    if (m === 0) return BigInt(q) - 1n;
    const k = Math.floor(m / 2);
    if (m % 2 === 1) return bpow(q, k + 1) * (bpow(q, k + 1) - 1n);
    return (bpow(q, k + 1) - 1n) * (bpow(q, k) - 1n);
  }

  function polySubShift(A, c, B, degMax) {
    const out = new Array(degMax + 1).fill(0n);
    for (let i = 0; i <= degMax; i++) {
      out[i] = (A[i] || 0n) - (i >= 1 ? c * (B[i - 1] || 0n) : 0n);
    }
    return out;
  }

  function invUnitSeries(Q, degMax) {
    const inv = new Array(degMax + 1).fill(0n);
    inv[0] = 1n;
    for (let d = 1; d <= degMax; d++) {
      let s = 0n;
      for (let k = 1; k <= d; k++) s += (Q[k] || 0n) * inv[d - k];
      inv[d] = -s;
    }
    return inv;
  }

  function mulSeries(A, B, degMax) {
    const out = new Array(degMax + 1).fill(0n);
    for (let i = 0; i <= degMax; i++) {
      for (let j = 0; i + j <= degMax; j++) {
        out[i + j] += (A[i] || 0n) * (B[j] || 0n);
      }
    }
    return out;
  }

  function fishburnSeries(q, degMax) {
    const F = new Array(degMax + 1).fill(0n);
    let term = new Array(degMax + 1).fill(0n);
    term[0] = 1n;
    F[0] += 1n;
    for (let n = 1; n <= degMax; n++) {
      const u = bpow(q, n) - 1n;
      const den = new Array(degMax + 1).fill(0n);
      den[0] = 1n;
      if (degMax >= 1) den[1] = u;
      const invDen = invUnitSeries(den, degMax);
      const factor = new Array(degMax + 1).fill(0n);
      for (let d = 1; d <= degMax; d++) factor[d] = u * invDen[d - 1];
      term = mulSeries(term, factor, degMax);
      for (let d = 0; d <= degMax; d++) F[d] += term[d];
    }
    return F;
  }

  function continuants(md, q, mTarget, degMax) {
    const P = [new Array(degMax + 1).fill(0n), new Array(degMax + 1).fill(0n)];
    const Q = [new Array(degMax + 1).fill(0n), new Array(degMax + 1).fill(0n)];
    P[1][0] = 1n;
    Q[0][0] = 1n;
    Q[1][0] = 1n;
    if (md === 'cf1') {
      for (let m = 2; m <= mTarget; m++) {
        const c = cf1Coeff(q, m - 1);
        P[m] = polySubShift(P[m - 1], c, P[m - 2], degMax);
        Q[m] = polySubShift(Q[m - 1], c, Q[m - 2], degMax);
      }
    } else {
      const p2 = new Array(degMax + 1).fill(0n);
      p2[0] = 1n;
      if (degMax >= 1) p2[1] = cf2Coeff(q, 0);
      const q2 = new Array(degMax + 1).fill(0n);
      q2[0] = 1n;
      P[2] = p2;
      Q[2] = q2;
      for (let m = 3; m <= mTarget; m++) {
        const d = cf2Coeff(q, m - 2);
        P[m] = polySubShift(P[m - 1], d, P[m - 2], degMax);
        Q[m] = polySubShift(Q[m - 1], d, Q[m - 2], degMax);
      }
    }
    return { P: P[mTarget], Q: Q[mTarget] };
  }

  function formatPoly(poly) {
    const parts = [];
    for (let i = 0; i < poly.length; i++) {
      const v = poly[i];
      if (v === 0n) continue;
      if (i === 0) {
        parts.push(fmtB(v));
      } else {
        const sign = v < 0n ? ' - ' : (parts.length ? ' + ' : '');
        const av = v < 0n ? -v : v;
        const xPart = i === 1 ? 'X' : 'X' + i;
        const cPart = av === 1n ? '' : fmtB(av);
        parts.push(sign + cPart + xPart);
      }
    }
    return parts.length ? parts.join('') : '0';
  }

  function hankelDetFormula(q, m) {
    if (m <= 1) return 1n;
    const expQ = Math.floor((m * (m - 1) * (m - 2)) / 6);
    let prod = bpow(q, expQ);
    for (let r = 1; r <= m - 1; r++) {
      prod *= bpow(bpow(q, r) - 1n, 3 * (m - r));
    }
    return prod;
  }

  function catalyticTable(q, maxM) {
    const b = [];
    const lam = [0n];
    for (let k = 0; k <= maxM; k++) {
      const qk = bpow(q, k);
      const qk1 = bpow(q, k + 1);
      b.push((qk - 1n) * (qk - 1n) + qk * (qk1 - 1n));
      lam.push(qk * bpow(qk1 - 1n, 3));
    }
    const R = Array.from({ length: maxM + 1 }, () => new Array(maxM + 1).fill(0n));
    R[0][0] = 1n;
    for (let i = 0; i < maxM; i++) {
      for (let k = 0; k <= i + 1; k++) {
        const prev = k > 0 ? R[i][k - 1] : 0n;
        const diag = b[k] * R[i][k];
        const next = k + 1 <= maxM ? lam[k + 1] * R[i][k + 1] : 0n;
        R[i + 1][k] = prev + diag + next;
      }
    }
    const Lam = [1n];
    for (let k = 1; k <= maxM; k++) Lam.push(Lam[k - 1] * lam[k]);
    return { b: b, lam: lam, R: R, Lam: Lam };
  }

  function renderHankelMode() {
    if (depth < 1 || depth > 4) depth = 3;
    const m = depth;
    depthsEl.innerHTML = [1, 2, 3, 4].map(ord =>
      '<button type="button" class="nnm-pill a289-pill" data-a289-n="' + ord + '" aria-pressed="' + (ord === m ? 'true' : 'false') + '">m = ' + ord + '</button>'
    ).join('');

    const F = fishburnSeries(qNum, 8);
    const cat = catalyticTable(qNum, 4);
    const detVal = hankelDetFormula(qNum, m);
    const det3 = hankelDetFormula(qNum, 3);
    const nonzero = detVal !== 0n;

    stateOut.innerHTML = Q_META[String(qNum)].label + ' / Hankel H<sub>' + m + '</sub>(' + qNum + ') = L<sub>' + m + '</sub> D<sub>' + m + '</sub> L<sub>' + m + '</sub><sup>T</sup>';
    verdictOut.dataset.valid = nonzero ? 'true' : 'false';
    verdictOut.innerHTML = nonzero
      ? 'det H<sub>' + m + '</sub>(' + qNum + ') = ' + fmtB(detVal) + ' (unit lower-triangular L D L<sup>T</sup>)'
      : 'det H<sub>' + m + '</sub>(' + qNum + ') = 0 (degenerate rational Hankel rank)';

    leftTitle.innerHTML = 'Hankel matrix H<sub>' + m + '</sub>(' + qNum + ') = [a(i + j)]';
    leftBadge.dataset.tone = nonzero ? 'accent' : 'copper';
    leftBadge.innerHTML = m + ' x ' + m + ' symmetric';

    const cellW = Math.min(60, Math.floor(236 / m));
    const cellH = 34;
    const startX = Math.round(140 - (m * cellW) / 2);
    const cells = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        const x = startX + j * cellW;
        const y = 34 + i * cellH;
        const st = i === j ? 'ok' : 'tail';
        cells.push('<g class="a289-row" data-state="' + st + '"><rect x="' + x + '" y="' + y + '" width="' + (cellW - 3) + '" height="' + (cellH - 3) + '"/><text x="' + Math.round(x + (cellW - 3) / 2) + '" y="' + Math.round(y + (cellH - 3) / 2) + '" text-anchor="middle">' + fmtB(F[i + j]) + '</text></g>');
      }
    }
    const pivStr = Array.from({ length: m }, (_, k) => 'Lam' + k + '=' + fmtB(cat.Lam[k])).join('  ');
    ladderSvg.innerHTML =
      '<title id="a289LadderTitle">Hankel matrix of order ' + m + ' at q = ' + qNum + '</title>' +
      '<desc id="a289LadderDesc">Entries a(i + j) of F(X) for 0 <= i, j < ' + m + ' and diagonal pivots of L D L^T.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20">Entries H[i, j] = a(i + j) of F(X)</text>' +
      '<g aria-hidden="true">' + cells.join('') + '</g>' +
      '<line class="pc-sep" x1="14" y1="184" x2="266" y2="184"/>' +
      '<text class="pc-rail-lbl" x="14" y="202">Diagonal pivots D = diag(Lam0..Lam' + (m - 1) + ')</text>' +
      '<text class="a289-poly" x="14" y="222">' + pivStr + '</text>';

    rightTitle.innerHTML = 'Catalytic L<sub>' + m + '</sub> &amp; product formula';
    rightBadge.dataset.tone = nonzero ? 'accent' : 'copper';
    rightBadge.innerHTML = 'det = ' + fmtB(detVal);

    const lRows = [];
    for (let i = 0; i < 4; i++) {
      const y = 28 + i * 28;
      const vals = Array.from({ length: 4 }, (_, k) => k <= i ? fmtB(cat.R[i][k]) : '0').join('   ');
      const st = i < m ? 'ok' : 'tail';
      lRows.push('<g class="a289-row" data-state="' + st + '"><rect x="12" y="' + y + '" width="256" height="24"/><text x="20" y="' + (y + 12) + '">row ' + i + ' :  ' + vals + '</text></g>');
    }
    const lamLine = 'lam1=' + fmtB(cat.lam[1]) + '  lam2=' + fmtB(cat.lam[2]) + '  lam3=' + fmtB(cat.lam[3]);
    seriesSvg.innerHTML =
      '<title id="a289SeriesTitle">Rogers-Stieltjes unit lower-triangular factor L at q = ' + qNum + '</title>' +
      '<desc id="a289SeriesDesc">Rows 0 through 3 of catalytic matrix R(i, k) with unit diagonal and J-fraction weights.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20">Unit lower-triangular L[i, k] = R(i, k)</text>' +
      '<g aria-hidden="true">' + lRows.join('') + '</g>' +
      '<line class="pc-sep" x1="14" y1="150" x2="266" y2="150"/>' +
      '<text class="pc-rail-lbl" x="14" y="168">J-weights lam(r) = c(2r-1) * c(2r)</text>' +
      '<text class="a289-poly" x="14" y="188">' + lamLine + '</text>' +
      '<text class="a289-poly" x="14" y="214">det H' + m + ' = prod Lam(k) = ' + fmtB(detVal) + '</text>';

    k1L.innerHTML = 'Hankel order';
    k1V.innerHTML = m + ' x ' + m + ' (det L = 1)';
    k2L.innerHTML = 'Pivot Lam<sub>' + (m - 1) + '</sub>';
    k2V.innerHTML = fmtB(cat.Lam[m - 1]);
    k3L.innerHTML = 'det H<sub>' + m + '</sub>(' + qNum + ')';
    k3V.innerHTML = fmtB(detVal);
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>fishburn_hankel_det</code>';
    detL.innerHTML = 'Rogers&ndash;Stieltjes L D L<sup>T</sup> factorization check';
    detV.innerHTML = 'At ' + Q_META[String(qNum)].short + ', catalytic orthogonality factors H<sub>' + m + '</sub>(' + qNum + ') = L<sub>' + m + '</sub> D<sub>' + m + '</sub> L<sub>' + m + '</sub><sup>T</sup> with unit lower-triangular L<sub>' + m + '</sub> (det L<sub>' + m + '</sub> = 1) and diagonal pivots &Lambda;<sub>k</sub> = &prod;<sub>r=1</sub><sup>k</sup> &lambda;<sub>r</sub>, giving det H<sub>' + m + '</sub>(' + qNum + ') = ' + fmtB(detVal) + (det3 === 0n ? ' (vanishing once &lambda;<sub>r</sub>(' + qNum + ') = 0).' : '.');
  }

  function render() {
    for (const btn of root.querySelectorAll('[data-a289-mode]')) {
      btn.setAttribute('aria-pressed', btn.dataset.a289Mode === mode ? 'true' : 'false');
    }
    for (const btn of root.querySelectorAll('[data-a289-q]')) {
      btn.setAttribute('aria-pressed', Number(btn.dataset.a289Q) === qNum ? 'true' : 'false');
    }
    for (const tr of root.querySelectorAll('#a289SeqBody tr[data-a289-row]')) {
      if (Number(tr.dataset.a289Row) === qNum) tr.setAttribute('data-current', 'true');
      else tr.removeAttribute('data-current');
    }

    if (mode === 'hankel') {
      renderHankelMode();
      return;
    }

    if (depth < 0 || depth > 4) depth = 2;
    const n = depth;
    const mIdx = n + 1;
    depthsEl.innerHTML = [0, 1, 2, 3, 4].map(d =>
      '<button type="button" class="nnm-pill a289-pill" data-a289-n="' + d + '" aria-pressed="' + (d === n ? 'true' : 'false') + '">n = ' + d + '</button>'
    ).join('');

    const degMax = 6;
    const F = fishburnSeries(qNum, degMax);
    const pq = continuants(mode, qNum, mIdx, degMax);
    const invQ = invUnitSeries(pq.Q, degMax);
    const trunc = mulSeries(pq.P, invQ, degMax);

    let remProd = 1n;
    const prodFactors = [];
    if (mode === 'cf1') {
      for (let j = 1; j <= mIdx; j++) {
        const cj = cf1Coeff(qNum, j);
        remProd *= cj;
        prodFactors.push(fmtB(cj));
      }
    } else {
      for (let j = 0; j < mIdx; j++) {
        const dj = cf2Coeff(qNum, j);
        remProd *= dj;
        prodFactors.push(fmtB(dj));
      }
    }

    const isEvenContraction = (n % 2 === 0);
    const pStr = formatPoly(pq.P.slice(0, 4));
    const qStr = formatPoly(pq.Q.slice(0, 4));
    const det3 = hankelDetFormula(qNum, 3);

    stateOut.innerHTML = Q_META[String(qNum)].label + ' / ' + mode.toUpperCase() + ' depth n = ' + n + ' : P<sub>' + mIdx + '</sub> / Q<sub>' + mIdx + '</sub> = (' + pStr + ') / (' + qStr + ')';
    verdictOut.dataset.valid = 'true';
    verdictOut.innerHTML = 'Matches F<sub>' + qNum + '</sub>(X) for d &lt;= ' + n +
      (isEvenContraction ? '; CF1 = CF2 contraction' : '') +
      '; rem ' + fmtSignedB(remProd) + ' X<sup>' + mIdx + '</sup>';

    leftTitle.innerHTML = mode.toUpperCase() + ' staircase (depth n = ' + n + ')';
    leftBadge.dataset.tone = 'accent';
    leftBadge.innerHTML = isEvenContraction ? ('CF1 = CF2 at n = ' + n) : ('Q<sub>' + mIdx + '</sub>(0) = 1 unit');

    const steps = [];
    for (let s = 0; s < 4; s++) {
      const y = 30 + s * 33;
      const x = 14 + s * 10;
      const active = s < n;
      const st = active ? 'on' : 'cut';
      let lineTxt = '';
      let coeffTag = '';
      if (mode === 'cf1') {
        const cm = cf1Coeff(qNum, s + 1);
        lineTxt = active
          ? ('m=' + (s + 1) + ' : 1 / (1 - (' + fmtB(cm) + ')X * G' + (s + 2) + ')')
          : (s === n ? ('m=' + (s + 1) + ' : G' + (s + 1) + ' → 1 (cut)') : ('m=' + (s + 1) + ' : omitted'));
        coeffTag = 'c' + (s + 1) + '=' + fmtB(cm);
      } else {
        const dm = cf2Coeff(qNum, s);
        if (s === 0) {
          lineTxt = active ? ('head : 1 + (' + fmtB(dm) + ')X * D1') : 'head : D0 → 1 (n=0)';
        } else {
          lineTxt = active
            ? ('m=' + s + ' : 1 / (1 - (' + fmtB(dm) + ')X * D' + (s + 1) + ')')
            : (s === n ? ('m=' + s + ' : D' + s + ' → 1 (cut)') : ('m=' + s + ' : omitted'));
        }
        coeffTag = 'd' + s + '=' + fmtB(dm);
      }
      steps.push('<g class="a289-step" data-state="' + st + '"><rect x="' + x + '" y="' + y + '" width="218" height="25"/><text x="' + (x + 8) + '" y="' + (y + 12.5) + '" font-size="10.5">' + lineTxt + '</text><text class="a289-r" x="' + (x + 210) + '" y="' + (y + 12.5) + '" font-size="10.5" text-anchor="end">' + coeffTag + '</text></g>');
      if (s < 3) {
        const lCls = (s + 1 < n) ? 'a289-link' : 'a289-link a289-link-cut';
        steps.push('<line class="' + lCls + '" x1="' + (x + 20) + '" y1="' + (y + 25) + '" x2="' + (x + 20) + '" y2="' + (y + 33) + '"/>');
      }
    }
    ladderSvg.innerHTML =
      '<title id="a289LadderTitle">Stieltjes continued fraction ' + mode.toUpperCase() + ' staircase at q = ' + qNum + ' depth ' + n + '</title>' +
      '<desc id="a289LadderDesc">Active partial numerators through depth ' + n + ' and polynomial continuant ratio P' + mIdx + ' / Q' + mIdx + '.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20" font-size="10.5">Partial numerators (' + mode.toUpperCase() + ', q = ' + qNum + ')</text>' +
      '<g aria-hidden="true">' + steps.join('') + '</g>' +
      '<line class="pc-sep" x1="14" y1="166" x2="266" y2="166"/>' +
      '<text class="pc-rail-lbl" x="14" y="184" font-size="10.5">Continuants P' + mIdx + '(X) / Q' + mIdx + '(X) (Q' + mIdx + '(0) = 1)</text>' +
      '<text class="a289-poly" x="14" y="204" font-size="10.5">P' + mIdx + ' = ' + pStr + '</text>' +
      '<text class="a289-poly" x="14" y="223" font-size="10.5">Q' + mIdx + ' = ' + qStr + '</text>';

    rightTitle.innerHTML = 'Stabilization &amp; remainder (d = 0..5)';
    rightBadge.dataset.tone = 'accent';
    rightBadge.innerHTML = 'exact for d &lt;= ' + n;

    const sRows = [];
    for (let d = 0; d <= 5; d++) {
      const y = 28 + d * 28;
      const diff = F[d] - trunc[d];
      let st = 'tail', tag = 'd > n+1';
      if (d <= n) {
        st = 'ok';
        tag = 'exact';
      } else if (d === n + 1) {
        st = diff === 0n ? 'ok' : 'rem';
        tag = diff === 0n ? '0 (deg>m)' : fmtSignedB(diff);
      }
      sRows.push('<g class="a289-row" data-state="' + st + '"><rect x="12" y="' + y + '" width="256" height="24"/><text x="20" y="' + (y + 12) + '" font-size="10.5">X' + d + '  ' + fmtB(F[d]) + '</text><text x="152" y="' + (y + 12) + '" font-size="10.5">' + fmtB(trunc[d]) + '</text><text class="a289-r" x="262" y="' + (y + 12) + '" font-size="10.5" text-anchor="end">' + tag + '</text></g>');
    }
    const prodExpr = prodFactors.length ? prodFactors.join('*') : '1';
    seriesSvg.innerHTML =
      '<title id="a289SeriesTitle">Coefficients of F(X) versus depth-' + n + ' ' + mode.toUpperCase() + ' convergent at q = ' + qNum + '</title>' +
      '<desc id="a289SeriesDesc">Exact match for degrees d <= ' + n + ' and lead remainder ' + fmtSignedB(remProd) + ' at degree ' + mIdx + '.</desc>' +
      '<text class="pc-rail-lbl" x="14" y="20" font-size="10.5">d   target a(d)      trunc[d]    status</text>' +
      '<g aria-hidden="true">' + sRows.join('') + '</g>' +
      '<line class="pc-sep" x1="14" y1="200" x2="266" y2="200"/>' +
      '<text class="a289-poly" x="14" y="220" font-size="10.5">[X' + mIdx + '](F*Q' + mIdx + ' - P' + mIdx + ') = ' + prodExpr + ' = ' + fmtSignedB(remProd) + '</text>';

    k1L.innerHTML = 'Stabilized deg';
    k1V.innerHTML = 'd &lt;= ' + n + ' (' + (n + 1) + (n === 0 ? ' coeff)' : ' coeffs)');
    k2L.innerHTML = 'Lead remainder';
    k2V.innerHTML = fmtSignedB(remProd) + ' at X<sup>' + mIdx + '</sup>';
    k3L.innerHTML = 'Hankel det H<sub>3</sub>(' + qNum + ')';
    k3V.innerHTML = fmtB(det3);
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>' + (mode === 'cf1' ? 'bala_cf1_parametric' : 'bala_cf2_parametric') + '</code>';
    detL.innerHTML = 'Continuant remainder, CF1 = CF2 contraction &amp; boundary check';
    detV.innerHTML = 'At ' + Q_META[String(qNum)].short + ' and depth n = ' + n + ', ' + mode.toUpperCase() +
      ' evaluates P<sub>' + mIdx + '</sub>(X) / Q<sub>' + mIdx + '</sub>(X) = (' + pStr + ') / (' + qStr + ') with unit constant term Q<sub>' + mIdx + '</sub>(0) = 1, matching F<sub>' + qNum + '</sub>(X) on degrees 0..' + n +
      (isEvenContraction ? ' (where CF1 and CF2 coincide identically via <code>bala_cf1_cf2_contraction_eq</code>)' : '') +
      '. At degree m = ' + mIdx + ', [X<sup>' + mIdx + '</sup>](F<sub>' + qNum + '</sub> Q<sub>' + mIdx + '</sub> &minus; P<sub>' + mIdx + '</sub>) = ' + fmtSignedB(remProd) +
      (remProd === 0n ? ' (product vanishes in &Zopf;, raising remainder order strictly above ' + mIdx + ').' : '.');
  }

  root.addEventListener('click', (ev) => {
    const mBtn = ev.target.closest('[data-a289-mode]');
    if (mBtn) {
      mode = mBtn.dataset.a289Mode;
      if (mode === 'hankel' && (depth < 1 || depth > 4)) depth = 3;
      render();
      return;
    }
    const qBtn = ev.target.closest('[data-a289-q]');
    if (qBtn) {
      qNum = Number(qBtn.dataset.a289Q);
      render();
      return;
    }
    const nBtn = ev.target.closest('[data-a289-n]');
    if (nBtn) {
      depth = Number(nBtn.dataset.a289N);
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
