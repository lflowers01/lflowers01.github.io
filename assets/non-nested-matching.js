(() => {
  const root = document.getElementById('nnm-workbench');
  if (!root) return;

  const stateOut = document.getElementById('nnmStateOut');
  const verdictOut = document.getElementById('nnmVerdictOut');
  const presetsBox = document.getElementById('nnmPresets');
  const togglesBox = document.getElementById('nnmToggles');
  const svg = document.getElementById('nnmArcSvg');
  const c1L = document.getElementById('nnmCol1Label');
  const c1V = document.getElementById('nnmCol1Out');
  const c2L = document.getElementById('nnmCol2Label');
  const c2V = document.getElementById('nnmCol2Out');
  const c3L = document.getElementById('nnmCol3Label');
  const c3V = document.getElementById('nnmCol3Out');
  const c4L = document.getElementById('nnmCol4Label');
  const c4V = document.getElementById('nnmCol4Out');
  const detL = document.getElementById('nnmDetailLabel');
  const detV = document.getElementById('nnmDetailOut');

  const K7_EDGES = [[1, 4], [2, 4], [2, 5], [3, 5], [3, 6]];
  const K5_EDGES = [[0, 2], [1, 3], [2, 4], [0, 3], [1, 4]];

  let mode = 'k7';
  let activePreset = 'k7-b1';
  // false = Red, true = Blue
  let k7Bits = [false, true, false, false, true];
  let k5Submode = 'k5';
  let k5Bits = [false, true, true, false, true];
  let polarMask = (1 << 0) | (1 << 4);

  const PRESETS = {
    k7: [
      { id: 'k7-b1', label: 'Hole p=5 (Br. 1)', bits: [false, true, false, false, true] },
      { id: 'k7-b2', label: 'Red 5-matching (Br. 2)', bits: [false, true, false, false, false] },
      { id: 'k7-b4', label: 'Contig {0..5} (Br. 4)', bits: [true, true, true, false, false] },
      { id: 'k7-b7', label: 'Hole p=4 (Br. 7)', bits: [false, false, true, true, true] },
      { id: 'k7-b9', label: 'Crossing Q* (Br. 9)', bits: [false, false, false, true, true] },
    ],
    k5: [
      { id: 'k5-mix', label: 'Mixed 5-cycle (m=5)', sub: 'k5', bits: [false, true, true, false, true] },
      { id: 'k5-red', label: 'All-red 5-cycle (m=5)', sub: 'k5', bits: [false, false, false, false, false] },
      { id: 'k5-blue', label: 'Three-blue 5-cycle (m=5)', sub: 'k5', bits: [false, true, false, true, true] },
      { id: 'k4-block', label: 'K4 lower-bound blocker (m=4)', sub: 'k4', bits: [false, true, true, false, true] },
    ],
    polar: [
      { id: 'p-h2-cross', label: 'S={0,4} (|S|=2, blocked)', mask: (1 << 0) | (1 << 4) },
      { id: 'p-h2-red', label: 'S={0,1} (|S|=2 <= n-2)', mask: (1 << 0) | (1 << 1) },
      { id: 'p-h3-break', label: 'S={0,1,3} (|S|=3 = n-1)', mask: (1 << 0) | (1 << 1) | (1 << 3) },
      { id: 'p-h5-viol', label: 'S={0..4} (|S|=5, 2(a+b)=6)', mask: 31 },
      { id: 'p-h7-qual', label: 'S={0..6} (|S|=7, reduces)', mask: 127 },
    ],
  };

  function fmtPairs(pairs) {
    if (!pairs.length) return 'empty';
    return '{' + pairs.map(([u, v]) => '(' + u + ', ' + v + ')').join(', ') + '}';
  }

  function arcD(x1, x2, yBase, scale, minH, maxH) {
    const span = Math.abs(x2 - x1);
    const rx = (span / 2).toFixed(1);
    const ry = Math.min(maxH, minH + span * scale).toFixed(1);
    return 'M ' + x1 + ' ' + yBase + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + x2 + ' ' + yBase;
  }

  function evalK7(bits) {
    const [e14, e24, e25, e35, e36] = bits;
    if (e24 && e36) {
      return {
        branch: 1, kind: 'safe', sSet: [0, 1, 2, 3, 4, 6], hole: 5,
        mR: [[0, 2], [1, 3]], mB: [[2, 4], [3, 6]],
        note: 'Single-hole prefix S = {0, 1, 2, 3, 4, 6} skips hole p = 5. Every chord in M<sub>R</sub> = {(0, 2), (1, 3)} and M<sub>B</sub> = {(2, 4), (3, 6)} has left endpoint below 5 and right endpoint at most 6 (missing 5), so none can nest with {5} &cup; {7, &hellip;, m &minus; 1}; deleting S reduces (5, n) to (3, n &minus; 2) on m &minus; 6 = 2(n &minus; 2) + 2 vertices.',
      };
    }
    if (e24 && !e36 && !e25) {
      return {
        branch: 2, kind: 'red5', mR3: [[0, 1], [2, 5], [3, 6]],
        note: 'Queried chords (2, 5) and (3, 6) are both red, combining with forced red (0, 1) into the non-nested 3-matching {(0, 1), (2, 5), (3, 6)} (left 0 &lt; 2 &lt; 3, right 1 &lt; 5 &lt; 6). Appending the forced right-end red 2-matching gives a red non-nested 5-matching.',
      };
    }
    if (e24 && !e36 && e25 && !e14) {
      return {
        branch: 3, kind: 'red5', mR3: [[0, 2], [1, 4], [3, 6]],
        note: 'Queried chords (1, 4) and (3, 6) are both red, combining with forced red (0, 2) into {(0, 2), (1, 4), (3, 6)} (left 0 &lt; 1 &lt; 3, right 2 &lt; 4 &lt; 6) plus the forced right-end red 2-matching for a red non-nested 5-matching.',
      };
    }
    if (e24 && !e36 && e25 && e14) {
      return {
        branch: 4, kind: 'safe', sSet: [0, 1, 2, 3, 4, 5], hole: null,
        mR: [[0, 2], [1, 3]], mB: [[1, 4], [2, 5]],
        note: 'Contiguous prefix S = {0, 1, 2, 3, 4, 5} contains red M<sub>R</sub> = {(0, 2), (1, 3)} and blue M<sub>B</sub> = {(1, 4), (2, 5)}. Because every endpoint in S lies strictly left of {6, &hellip;, m &minus; 1}, all four chords are S-safe, reducing (5, n) to (3, n &minus; 2) on m &minus; 6 vertices.',
      };
    }
    if (!e24 && !e35) {
      return {
        branch: 5, kind: 'red5', mR3: [[0, 1], [2, 4], [3, 5]],
        note: 'Queried chords (2, 4) and (3, 5) are both red, pairing with forced red (0, 1) to form {(0, 1), (2, 4), (3, 5)} (left 0 &lt; 2 &lt; 3, right 1 &lt; 4 &lt; 5) and joining the right-end red 2-matching into a red non-nested 5-matching.',
      };
    }
    if (!e24 && e35 && !e36) {
      return {
        branch: 6, kind: 'red5', mR3: [[0, 1], [2, 4], [3, 6]],
        note: 'Queried chords (2, 4) and (3, 6) are both red, pairing with forced red (0, 1) to form {(0, 1), (2, 4), (3, 6)} (left 0 &lt; 2 &lt; 3, right 1 &lt; 4 &lt; 6) and joining the right-end red 2-matching into a red non-nested 5-matching.',
      };
    }
    if (!e24 && e35 && e36 && e25) {
      return {
        branch: 7, kind: 'safe', sSet: [0, 1, 2, 3, 5, 6], hole: 4,
        mR: [[0, 2], [1, 3]], mB: [[2, 5], [3, 6]],
        note: 'Single-hole prefix S = {0, 1, 2, 3, 5, 6} skips hole p = 4. Both M<sub>R</sub> = {(0, 2), (1, 3)} and M<sub>B</sub> = {(2, 5), (3, 6)} have left endpoints strictly below 4 and right endpoints in S, so Lemma 3.3(ii) proves S-safety and reduces (5, n) to (3, n &minus; 2).',
      };
    }
    if (!e24 && e35 && e36 && !e25 && e14) {
      return {
        branch: 8, kind: 'safe', sSet: [0, 1, 2, 3, 4, 5], hole: null,
        mR: [[0, 2], [1, 3]], mB: [[1, 4], [3, 5]],
        note: 'Contiguous prefix S = {0, 1, 2, 3, 4, 5} supports red M<sub>R</sub> = {(0, 2), (1, 3)} and blue crossing M<sub>B</sub> = {(1, 4), (3, 5)} (left 1 &lt; 3, right 4 &lt; 5), safely reducing (5, n) to (3, n &minus; 2) on m &minus; 6 vertices.',
      };
    }
    return {
      branch: 9, kind: 'red5', mR3: [[0, 3], [1, 4], [2, 5]],
      note: 'Queried chords (1, 4) and (2, 5) are both red, combining with forced red (0, 3) into the 3-way crossing matching {(0, 3), (1, 4), (2, 5)} (left 0 &lt; 1 &lt; 2, right 3 &lt; 4 &lt; 5) plus the right-end red 2-matching for a red non-nested 5-matching.',
    };
  }

  function evalK5(bits) {
    // Find monochromatic non-nested 2-matching among the 5-cycle chords
    const pairs = K5_EDGES.map((e, idx) => ({ u: e[0], v: e[1], blue: bits[idx] }));
    for (let i = 0; i < pairs.length; i++) {
      for (let j = i + 1; j < pairs.length; j++) {
        const a = pairs[i], b = pairs[j];
        if (a.blue !== b.blue) continue;
        const [lo, hi] = a.u < b.u ? [a, b] : [b, a];
        if (lo.u !== hi.u && lo.u !== hi.v && lo.v !== hi.u && lo.v !== hi.v && lo.v < hi.v) {
          return { color: lo.blue ? 'blue' : 'red', match: [[lo.u, lo.v], [hi.u, hi.v]] };
        }
      }
    }
    return { color: 'red', match: [[0, 2], [1, 3]] };
  }

  function polarColor(u, v) {
    if (u < 3 && v < 8) return false;
    if (u >= 3 && v >= 8) return true;
    return ((u + v) % 2) === 1;
  }

  function findNestWitness(mask, u, v) {
    for (let x = 0; x < 11; x++) {
      if (mask & (1 << x)) continue;
      for (let y = x + 1; y < 11; y++) {
        if (mask & (1 << y)) continue;
        if ((u < x && y < v) || (x < u && v < y)) return [x, y];
      }
    }
    return null;
  }

  function maxNonNested(edges) {
    let best = [];
    function dfs(idx, cur, used, lastU, lastV) {
      if (cur.length > best.length) best = cur.slice();
      if (cur.length + (edges.length - idx) <= best.length) return;
      for (let i = idx; i < edges.length; i++) {
        const [u, v] = edges[i];
        if (u > lastU && v > lastV && !(used & ((1 << u) | (1 << v)))) {
          cur.push(edges[i]);
          dfs(i + 1, cur, used | (1 << u) | (1 << v), u, v);
          cur.pop();
        }
      }
    }
    dfs(0, [], 0, -1, -1);
    return best;
  }

  function evalPolar(mask) {
    const sVerts = [];
    for (let i = 0; i < 11; i++) if (mask & (1 << i)) sVerts.push(i);
    const safeRed = [], safeBlue = [];
    let sampleBlocked = null;
    for (let i = 0; i < sVerts.length; i++) {
      for (let j = i + 1; j < sVerts.length; j++) {
        const u = sVerts[i], v = sVerts[j];
        const wit = findNestWitness(mask, u, v);
        if (!wit) {
          if (polarColor(u, v)) safeBlue.push([u, v]);
          else safeRed.push([u, v]);
        } else if (!sampleBlocked && !(v < 3 || u >= 8)) {
          sampleBlocked = { edge: [u, v], witness: wit, blue: polarColor(u, v) };
        }
      }
    }
    const mR = maxNonNested(safeRed);
    const mB = maxNonNested(safeBlue);
    const a = mR.length, b = mB.length, sz = sVerts.length;
    const minDec = Math.min(2 * a + b, a + 2 * b);
    const crossSafe = safeRed.concat(safeBlue).filter(([u, v]) => !(v < 3 || u >= 8));
    return { sVerts, sz, mR, mB, a, b, minDec, crossSafe, sampleBlocked, safeRed, safeBlue };
  }

  function renderPresets() {
    const list = PRESETS[mode];
    presetsBox.innerHTML = list.map((p) => (
      '<button type="button" data-nnm-preset="' + p.id + '" aria-pressed="' + (activePreset === p.id) + '">' + p.label + '</button>'
    )).join('');
  }

  function renderToggles() {
    if (mode === 'k7') {
      togglesBox.setAttribute('aria-label', 'Toggle colours of the 5 queried cross-edges on K7');
      togglesBox.innerHTML = K7_EDGES.map(([u, v], idx) => {
        const blue = k7Bits[idx];
        return '<button type="button" class="nnm-pill" data-nnm-edge="' + idx + '" data-color="' + (blue ? 'blue' : 'red') + '" aria-pressed="' + blue + '">(' + u + ', ' + v + '): ' + (blue ? 'Blue' : 'Red') + '</button>';
      }).join('');
    } else if (mode === 'k5') {
      togglesBox.setAttribute('aria-label', 'Toggle colours of the 5-cycle chords on K5');
      if (k5Submode === 'k4') {
        togglesBox.innerHTML = '<span class="nnm-fixed-note">Cockayne-Lorimer partition on K<sub>4</sub> (0..3): edges from 0 are Red; edges inside {1, 2, 3} are Blue.</span>';
      } else {
        togglesBox.innerHTML = K5_EDGES.map(([u, v], idx) => {
          const blue = k5Bits[idx];
          return '<button type="button" class="nnm-pill" data-nnm-k5edge="' + idx + '" data-color="' + (blue ? 'blue' : 'red') + '" aria-pressed="' + blue + '">(' + u + ', ' + v + '): ' + (blue ? 'Blue' : 'Red') + '</button>';
        }).join('');
      }
    } else {
      togglesBox.setAttribute('aria-label', 'Toggle vertices in subset S on polar coloring');
      togglesBox.innerHTML = Array.from({ length: 11 }, (_, v) => {
        const inS = Boolean(polarMask & (1 << v));
        const blk = v < 3 ? 'A' : (v < 8 ? 'B' : 'C');
        return '<button type="button" class="nnm-vbtn" data-nnm-vert="' + v + '" data-block="' + blk + '" aria-pressed="' + inS + '">' + blk + ':' + v + '</button>';
      }).join('');
    }
  }

  function renderK7() {
    const res = evalK7(k7Bits);
    const xs = [42, 104, 166, 228, 290, 352, 414];
    const sx = [504, 550, 596, 642];
    const sLabels = ['a', 'b', 'c', 'd'];
    const sTags = ['m-4', 'm-3', 'm-2', 'm-1'];

    const bgArcs = [];
    const activeArcs = [];
    const activeKey = new Set();
    if (res.kind === 'safe') {
      res.mR.forEach(([u, v]) => { activeKey.add(u + '-' + v); activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="red" d="' + arcD(xs[u], xs[v], 176, 0.42, 18, 152) + '"/>'); });
      res.mB.forEach(([u, v]) => { activeKey.add(u + '-' + v); activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="blue" d="' + arcD(xs[u], xs[v], 176, 0.42, 18, 152) + '"/>'); });
      bgArcs.push('<path class="nnm-arc nnm-arc-faint" data-color="red" d="' + arcD(sx[0], sx[2], 176, 0.42, 18, 152) + '"/>');
      bgArcs.push('<path class="nnm-arc nnm-arc-faint" data-color="red" d="' + arcD(sx[1], sx[3], 176, 0.42, 18, 152) + '"/>');
    } else {
      res.mR3.forEach(([u, v]) => { activeKey.add(u + '-' + v); activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="red" d="' + arcD(xs[u], xs[v], 176, 0.42, 18, 152) + '"/>'); });
      activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="red" d="' + arcD(sx[0], sx[2], 176, 0.42, 18, 152) + '"/>');
      activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="red" d="' + arcD(sx[1], sx[3], 176, 0.42, 18, 152) + '"/>');
    }
    K7_EDGES.forEach(([u, v], idx) => {
      if (!activeKey.has(u + '-' + v)) {
        bgArcs.push('<path class="nnm-arc nnm-arc-faint" data-color="' + (k7Bits[idx] ? 'blue' : 'red') + '" d="' + arcD(xs[u], xs[v], 176, 0.42, 18, 152) + '"/>');
      }
    });

    const sLookup = new Set(res.sSet || []);
    const verts = xs.map((x, v) => {
      let vstate = 'out', tag = 'v' + v;
      if (res.kind === 'safe') {
        if (sLookup.has(v)) { vstate = 'in-s'; tag = 'in S'; }
        else if (res.hole === v) { vstate = 'hole'; tag = 'hole'; }
        else { tag = 'out'; }
      } else {
        const hit = res.mR3.some(([a, b]) => a === v || b === v);
        vstate = hit ? 'in-s' : 'out';
        tag = hit ? 'red M5' : 'unused';
      }
      return '<g class="nnm-v" data-vstate="' + vstate + '"><circle cx="' + x + '" cy="192" r="15"/><text class="nnm-vid" x="' + x + '" y="192">' + v + '</text><text class="nnm-vtag" x="' + x + '" y="221">' + tag + '</text></g>';
    }).join('') + '<text class="nnm-dots" x="459" y="192">...</text>' + sx.map((x, idx) => {
      const vstate = res.kind === 'red5' ? 'in-s' : 'out';
      return '<g class="nnm-v" data-vstate="' + vstate + '"><circle cx="' + x + '" cy="192" r="14"/><text class="nnm-vid" x="' + x + '" y="192">' + sLabels[idx] + '</text><text class="nnm-vtag" x="' + x + '" y="221">' + sTags[idx] + '</text></g>';
    }).join('');

    svg.innerHTML = (
      '<line class="nnm-spine" x1="28" y1="192" x2="428" y2="192"/>' +
      '<line class="nnm-spine" x1="490" y1="192" x2="656" y2="192"/>' +
      '<g class="nnm-bg-arcs" aria-hidden="true">' + bgArcs.join('') + '</g>' +
      '<g class="nnm-active-arcs" aria-hidden="true">' + activeArcs.join('') + '</g>' +
      '<g class="nnm-vertices" aria-hidden="true">' + verts + '</g>' +
      '<text class="nnm-zone" x="135" y="241">Forced red K4 {0..3}</text>' +
      '<text class="nnm-zone" x="352" y="241">Prefix tail {4..6}</text>' +
      '<text class="nnm-zone" x="573" y="241">Forced red suffix</text>'
    );

    if (res.kind === 'safe') {
      const holeTxt = res.hole === null ? 'contiguous {0..5}' : ('S = {' + res.sSet.join(', ') + '} (hole p = ' + res.hole + ')');
      stateOut.innerHTML = 'K<sub>7</sub> prefix / Branch ' + res.branch + ' of 9 : ' + holeTxt;
      verdictOut.innerHTML = 'Safe (2, 2)-reduction to R*(3, n - 2) on m - 6 vertices';
      verdictOut.setAttribute('data-valid', 'true');
      c1L.textContent = 'Outcome';
      c1V.textContent = res.hole === null ? 'Contiguous (2, 2)-prefix' : 'Single-hole (2, 2)-prefix';
      c2L.textContent = 'Red witness';
      c2V.innerHTML = 'M<sub>R</sub> = ' + fmtPairs(res.mR);
      c3L.textContent = 'Blue witness';
      c3V.innerHTML = 'M<sub>B</sub> = ' + fmtPairs(res.mB);
      c4L.textContent = 'Lean theorem';
      c4V.innerHTML = '<code>ramsey_non_nested_offdiag_five</code>';
    } else {
      stateOut.innerHTML = 'K<sub>7</sub> prefix / Branch ' + res.branch + ' of 9 : direct red 5-matching';
      verdictOut.innerHTML = '3 red chords in {0..6} + 2 in suffix = non-nested 5-matching';
      verdictOut.setAttribute('data-valid', 'true');
      c1L.textContent = 'Outcome';
      c1V.textContent = 'Direct red 5-matching';
      c2L.textContent = 'Prefix 3-matching';
      c2V.textContent = fmtPairs(res.mR3);
      c3L.textContent = 'Suffix 2-matching';
      c3V.textContent = '{(m-4, m-2), (m-3, m-1)}';
      c4L.textContent = 'Lean theorem';
      c4V.innerHTML = '<code>ramsey_non_nested_offdiag_five</code>';
    }
    detL.textContent = 'Mechanism & safety check';
    detV.innerHTML = res.note;
  }

  function renderK5() {
    if (k5Submode === 'k4') {
      const xs = [130, 270, 410, 550];
      const allPairs = [[0, 1, false], [0, 2, false], [0, 3, false], [1, 2, true], [1, 3, true], [2, 3, true]];
      const arcs = allPairs.map(([u, v, blue]) => (
        '<path class="nnm-arc nnm-arc-active" data-color="' + (blue ? 'blue' : 'red') + '" d="' + arcD(xs[u], xs[v], 176, 0.3, 24, 148) + '"/>'
      )).join('');
      const verts = xs.map((x, v) => (
        '<g class="nnm-v" data-vstate="' + (v === 0 ? 'hole' : 'in-s') + '"><circle cx="' + x + '" cy="192" r="16"/><text class="nnm-vid" x="' + x + '" y="192">' + v + '</text><text class="nnm-vtag" x="' + x + '" y="222">' + (v === 0 ? 'left < 1' : 'pool {1,2,3}') + '</text></g>'
      )).join('');
      svg.innerHTML = (
        '<line class="nnm-spine" x1="96" y1="192" x2="584" y2="192"/>' +
        '<g class="nnm-active-arcs" aria-hidden="true">' + arcs + '</g>' +
        '<g class="nnm-vertices" aria-hidden="true">' + verts + '</g>' +
        '<text class="nnm-zone" x="340" y="242">Cockayne-Lorimer lower-bound coloring on K4 (m = 4 = 3*2 - 2)</text>'
      );
      stateOut.innerHTML = 'K<sub>4</sub> blocker (m = 4 &lt; 3n - 1) : max monochromatic matching = 1';
      verdictOut.textContent = 'No monochromatic 2-matching exists (proves R_nn(2) >= 5)'.replace('R_nn', 'R');
      verdictOut.innerHTML = 'No monochromatic 2-matching exists (R<sub>nn</sub>(2) &gt;= 5)';
      verdictOut.setAttribute('data-valid', 'false');
      c1L.textContent = 'Max red matching';
      c1V.textContent = '1 (all share vertex 0)';
      c2L.textContent = 'Max blue matching';
      c2V.textContent = '1 (3 vertices < 4 needed)';
      c3L.textContent = 'General bound';
      c3V.textContent = 'm >= 2n + k - 1';
      c4L.textContent = 'Lean theorem';
      c4V.innerHTML = '<code>not_hasMonoNonNestedMatching_of_lt</code>';
      detL.textContent = 'Why 3n - 1 vertices are necessary';
      detV.innerHTML = 'Coloring (i, j) red when i &lt; k &minus; 1 and blue when i &ge; k &minus; 1 restricts red left endpoints to at most k &minus; 1 vertices and blue endpoints to at most 2n &minus; 1 vertices, blocking both a red k-matching and a blue n-matching even without the non-nesting condition.';
      return;
    }

    const xs = [100, 220, 340, 460, 580];
    const res = evalK5(k5Bits);
    const winKey = new Set(res.match.map(([u, v]) => u + '-' + v));
    const bgArcs = [], activeArcs = [];
    K5_EDGES.forEach(([u, v], idx) => {
      const col = k5Bits[idx] ? 'blue' : 'red';
      const d = arcD(xs[u], xs[v], 176, 0.28, 24, 150);
      if (winKey.has(u + '-' + v)) activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="' + col + '" d="' + d + '"/>');
      else bgArcs.push('<path class="nnm-arc nnm-arc-faint" data-color="' + col + '" d="' + d + '"/>');
    });
    const usedV = new Set(res.match.flat());
    const verts = xs.map((x, v) => (
      '<g class="nnm-v" data-vstate="' + (usedV.has(v) ? 'in-s' : 'out') + '"><circle cx="' + x + '" cy="192" r="16"/><text class="nnm-vid" x="' + x + '" y="192">' + v + '</text><text class="nnm-vtag" x="' + x + '" y="222">' + (usedV.has(v) ? 'matched' : 'free') + '</text></g>'
    )).join('');
    svg.innerHTML = (
      '<line class="nnm-spine" x1="70" y1="192" x2="610" y2="192"/>' +
      '<g class="nnm-bg-arcs" aria-hidden="true">' + bgArcs.join('') + '</g>' +
      '<g class="nnm-active-arcs" aria-hidden="true">' + activeArcs.join('') + '</g>' +
      '<g class="nnm-vertices" aria-hidden="true">' + verts + '</g>' +
      '<text class="nnm-zone" x="340" y="242">Crossing 5-cycle on K5: (0,2) - (1,3) - (2,4) - (0,3) - (1,4)</text>'
    );
    stateOut.innerHTML = 'K<sub>5</sub> exactness (m = 5, n = 2) : forced ' + res.color + ' non-nested 2-matching';
    verdictOut.textContent = fmtPairs(res.match) + ' is ' + res.color + ' and crossing (non-nested)';
    verdictOut.setAttribute('data-valid', 'true');
    c1L.textContent = 'Forced 2-matching';
    c1V.textContent = fmtPairs(res.match) + ' (' + res.color + ')';
    c2L.textContent = 'Endpoint order';
    c2V.textContent = res.match[0][0] + ' < ' + res.match[1][0] + ' and ' + res.match[0][1] + ' < ' + res.match[1][1];
    c3L.textContent = 'Kernel tree';
    c3V.textContent = '5 leaves, 9 nodes';
    c4L.textContent = 'Lean theorem';
    c4V.innerHTML = '<code>ramsey_non_nested.variants.three_mul_sub_one_le_five</code>';
    detL.textContent = '5-cycle pigeonhole argument';
    detV.innerHTML = 'Consecutive chords around the 5-cycle (0, 2)&ndash;(1, 3)&ndash;(2, 4)&ndash;(0, 3)&ndash;(1, 4) are vertex-disjoint and cross rather than nest. Because an odd 5-cycle cannot be properly 2-colored, every red/blue assignment makes two consecutive cycle chords the same color, proving R<sub>nn</sub>(2) = 5.';
  }

  function renderPolar() {
    const res = evalPolar(polarMask);
    const xs = Array.from({ length: 11 }, (_, i) => 40 + i * 60);
    const bgArcs = [], activeArcs = [];
    if (res.sampleBlocked) {
      const [bu, bv] = res.sampleBlocked.edge;
      const [wu, wv] = res.sampleBlocked.witness;
      bgArcs.push('<path class="nnm-arc nnm-arc-faint" data-color="' + (res.sampleBlocked.blue ? 'blue' : 'red') + '" d="' + arcD(xs[bu], xs[bv], 176, 0.25, 22, 150) + '"/>');
      bgArcs.push('<path class="nnm-arc nnm-arc-witness" d="' + arcD(xs[wu], xs[wv], 176, 0.25, 22, 150) + '"/>');
    }
    res.mR.forEach(([u, v]) => activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="red" d="' + arcD(xs[u], xs[v], 176, 0.25, 22, 150) + '"/>'));
    res.mB.forEach(([u, v]) => activeArcs.push('<path class="nnm-arc nnm-arc-active" data-color="blue" d="' + arcD(xs[u], xs[v], 176, 0.25, 22, 150) + '"/>'));

    const verts = xs.map((x, v) => {
      const inS = Boolean(polarMask & (1 << v));
      const blk = v < 3 ? 'A' : (v < 8 ? 'B' : 'C');
      return '<g class="nnm-v" data-vstate="' + (inS ? 'in-s' : 'out') + '"><circle cx="' + x + '" cy="192" r="15"/><text class="nnm-vid" x="' + x + '" y="192">' + v + '</text><text class="nnm-vtag" x="' + x + '" y="221">' + (inS ? 'in S' : blk) + '</text></g>';
    }).join('');

    svg.innerHTML = (
      '<line class="nnm-spine" x1="25" y1="192" x2="655" y2="192"/>' +
      '<line class="nnm-sep" x1="190" y1="168" x2="190" y2="230"/>' +
      '<line class="nnm-sep" x1="490" y1="168" x2="490" y2="230"/>' +
      '<g class="nnm-bg-arcs" aria-hidden="true">' + bgArcs.join('') + '</g>' +
      '<g class="nnm-active-arcs" aria-hidden="true">' + activeArcs.join('') + '</g>' +
      '<g class="nnm-vertices" aria-hidden="true">' + verts + '</g>' +
      '<text class="nnm-zone" x="100" y="242">Block A {0..2} (red)</text>' +
      '<text class="nnm-zone" x="340" y="242">Block B {3..7} (parity)</text>' +
      '<text class="nnm-zone" x="580" y="242">Block C {8..10} (blue)</text>'
    );

    const setStr = res.sVerts.length ? ('{' + res.sVerts.join(', ') + '}') : 'empty';
    const qualifies = res.sz >= 1 && res.a >= 1 && res.b >= 1 && res.a <= 3 && res.b <= 3 && res.sz <= res.minDec;
    stateOut.innerHTML = 'G<sub>polar</sub>(4) / S = ' + setStr + ' (|S| = ' + res.sz + ') : a = ' + res.a + ', b = ' + res.b;
    if (res.sz <= 2) {
      verdictOut.textContent = 'Horizon |S| <= n - 2 = 2: 2(a + b) = ' + (2 * (res.a + res.b)) + ' <= |S| = ' + res.sz;
      verdictOut.setAttribute('data-valid', 'false');
    } else if (qualifies) {
      verdictOut.textContent = 'Qualifying reduction: |S| = ' + res.sz + ' <= min(2a+b, a+2b) = ' + res.minDec;
      verdictOut.setAttribute('data-valid', 'true');
    } else {
      verdictOut.textContent = '|S| = ' + res.sz + ' vs min(2a+b, a+2b) = ' + res.minDec + ' (does not qualify)';
      verdictOut.setAttribute('data-valid', 'false');
    }
    c1L.textContent = 'Safe red / blue';
    c1V.innerHTML = 'a = ' + res.a + ' (' + fmtPairs(res.mR) + ') / b = ' + res.b + ' (' + fmtPairs(res.mB) + ')';
    c2L.textContent = '2(a + b) vs |S|';
    c2V.textContent = (2 * (res.a + res.b)) + ' vs ' + res.sz;
    c3L.textContent = 'Decrement budget';
    c3V.textContent = 'min(2a+b, a+2b) = ' + res.minDec;
    c4L.textContent = 'Lean theorem';
    c4V.innerHTML = res.sz <= 2 ? '<code>polarized_safe_horizon_obstruction</code>' : '<code>isSafeEdge_polar_blocks</code>';
    detL.textContent = 'Block confinement & horizon check';
    if (res.sz <= 2) {
      const witTxt = res.sampleBlocked
        ? (' Cross-block chord (' + res.sampleBlocked.edge[0] + ', ' + res.sampleBlocked.edge[1] + ') nests with complement pair (' + res.sampleBlocked.witness[0] + ', ' + res.sampleBlocked.witness[1] + ') outside S (dashed), so it is not S-safe.')
        : '';
      detV.innerHTML = 'Because |S| = ' + res.sz + ' &le; n &minus; 2 = 2, Lemma 5.2 confines every S-safe chord inside A = {0, 1, 2} (all red) or inside C = {8, 9, 10} (all blue), forcing 2(a + b) = ' + (2 * (res.a + res.b)) + ' &le; |S| = ' + res.sz + ' and excluding nonempty reductions obeying |S| &le; min(2a + b, a + 2b).' + witTxt;
    } else if (qualifies) {
      detV.innerHTML = 'At |S| = ' + res.sz + ' (&ge; 7 on G<sub>polar</sub>(4)), S covers enough of A and B to unlock a = ' + res.a + ' safe red chords and b = ' + res.b + ' safe blue chords with |S| = ' + res.sz + ' &le; min(2a + b, a + 2b) = ' + res.minDec + '.';
    } else {
      const crossNote = res.crossSafe.length
        ? (' Above n &minus; 2 = 2, cross-block chords such as (' + res.crossSafe[0][0] + ', ' + res.crossSafe[0][1] + ') can become S-safe, yet min(2a + b, a + 2b) = ' + res.minDec + ' still falls short of |S| = ' + res.sz + ' (or one color has 0 safe edges).')
        : (' Even with |S| = ' + res.sz + ' &gt; 2, S supports min(2a + b, a + 2b) = ' + res.minDec + ', which does not satisfy 1 &le; a, b &le; 3 and |S| &le; min(2a + b, a + 2b).');
      detV.innerHTML = crossNote;
    }
  }

  function renderAll() {
    root.querySelectorAll('[data-nnm-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.nnmMode === mode));
    });
    renderPresets();
    renderToggles();
    if (mode === 'k7') renderK7();
    else if (mode === 'k5') renderK5();
    else renderPolar();
  }

  root.addEventListener('click', (ev) => {
    const modeBtn = ev.target.closest('[data-nnm-mode]');
    if (modeBtn) {
      mode = modeBtn.dataset.nnmMode;
      activePreset = PRESETS[mode][0].id;
      if (mode === 'k5') { k5Submode = 'k5'; k5Bits = PRESETS.k5[0].bits.slice(); }
      renderAll();
      return;
    }
    const presetBtn = ev.target.closest('[data-nnm-preset]');
    if (presetBtn) {
      const p = PRESETS[mode].find((item) => item.id === presetBtn.dataset.nnmPreset);
      if (!p) return;
      activePreset = p.id;
      if (mode === 'k7') k7Bits = p.bits.slice();
      else if (mode === 'k5') { k5Submode = p.sub; k5Bits = p.bits.slice(); }
      else polarMask = p.mask;
      renderAll();
      return;
    }
    const edgeBtn = ev.target.closest('[data-nnm-edge]');
    if (edgeBtn) {
      const idx = Number(edgeBtn.dataset.nnmEdge);
      k7Bits[idx] = !k7Bits[idx];
      activePreset = '';
      renderAll();
      const next = togglesBox.querySelector('[data-nnm-edge="' + idx + '"]');
      if (next) next.focus();
      return;
    }
    const k5Btn = ev.target.closest('[data-nnm-k5edge]');
    if (k5Btn) {
      const idx = Number(k5Btn.dataset.nnmK5edge);
      k5Bits[idx] = !k5Bits[idx];
      activePreset = '';
      renderAll();
      const next = togglesBox.querySelector('[data-nnm-k5edge="' + idx + '"]');
      if (next) next.focus();
      return;
    }
    const vBtn = ev.target.closest('[data-nnm-vert]');
    if (vBtn) {
      const v = Number(vBtn.dataset.nnmVert);
      polarMask ^= (1 << v);
      activePreset = '';
      renderAll();
      const next = togglesBox.querySelector('[data-nnm-vert="' + v + '"]');
      if (next) next.focus();
    }
  });
})();
