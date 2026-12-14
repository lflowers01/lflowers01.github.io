(function () {
  const root = document.getElementById('bse-workbench');
  if (!root) return;

  const HUB_PTS = [
    [140, 126],
    [140, 34],
    [227, 98],
    [194, 200],
    [86, 200],
    [53, 98]
  ];
  const STAR_X = [
    [140, 80],
    [184, 112],
    [167, 163],
    [113, 163],
    [96, 112]
  ];
  const SPOKE_TAG = [[154, 102.5], [163, 114.5], [158, 146.5], [122, 146.5], [117, 114.5]];
  const OUTER_TAG = [[126, 57.5], [206, 99.5], [186, 181.5], [94, 181.5], [74, 99.5]];
  const BASE_CHORDS = [
    [1, 2, 0, 1], [1, 3, 2, 1], [1, 4, 4, 1], [1, 5, 6, 1],
    [2, 3, 2, 3], [2, 4, 4, 3], [2, 5, 6, 3],
    [3, 4, 4, 5], [3, 5, 6, 5],
    [4, 5, 6, 7]
  ];
  const STAR_BRANCHES = [
    { s: [0, 2, 4, 6], m: [3, 5, 7, 8, 9, 10, 11], cf: 8, ce: 1 },
    { s: [1, 2, 4, 6], m: [5, 7, 8, 9, 10, 11], cf: 8, ce: 0 },
    { s: [1, 3, 4, 6], m: [0, 7, 8, 9, 10, 11], cf: 8, ce: 2 },
    { s: [1, 3, 5, 6], m: [0, 2, 8, 9, 10, 11], cf: 8, ce: 4 },
    { s: [1, 3, 5, 7], m: [0, 2, 4, 8, 9, 10, 11], cf: 8, ce: 6 }
  ];

  const SWAP_EDGES = [[0, 0], [0, 1], [1, 0], [1, 2], [2, 0], [2, 1], [3, 1], [3, 2], [4, 2]];
  const SWAP_STEPS = [
    {
      pill: 'Step 0: Greedy buckets',
      phi: [0, 0, 1, 0, 2, 1, 2, 1, 2],
      cols: null,
      duplex: [0],
      swapPair: [2, 4],
      swapHub: 0,
      badge: '|A1(phi)| = 1 duplex vertex',
      rightBadge: 'Single mates collide at b0',
      verdict: '1-swap available at b0: swapping phi(a1,b0) <-> phi(a2,b0) creates duplex a2',
      valid: 'true',
      k3: '|A<sub>1</sub>| = 1 ({a<sub>0</sub>}), 2 swaps left',
      detL: 'Step 0: Initial B-singular bucket partition without Konig or Eulerian trails',
      detV: 'Assigning each hub b<sub>j</sub> &isin; B distinct slots in {0, 1, 2} immediately makes every bucket G<sub>i</sub> satisfy deg<sub>B</sub> &le; 1. Here only a<sub>0</sub> is duplex (both edges in G<sub>0</sub>); at hub b<sub>0</sub>, single vertex a<sub>1</sub> has edge (a<sub>1</sub>, b<sub>0</sub>) in G<sub>1</sub> while single mate a<sub>2</sub> already has (a<sub>2</sub>, b<sub>1</sub>) in G<sub>1</sub>, triggering a potential-increasing 1-swap.'
    },
    {
      pill: 'Step 1: After b0 swap',
      phi: [0, 0, 2, 0, 1, 1, 2, 1, 2],
      cols: null,
      duplex: [0, 2],
      swapPair: [3, 8],
      swapHub: 2,
      badge: '|A1(phi)| = 2 duplex vertices',
      rightBadge: 'Next 1-swap ready at hub b2',
      verdict: 'Swap 1 raised |A1| from 1 to 2 ({a0, a2}); one swap remains at hub b2',
      valid: 'true',
      k3: '|A<sub>1</sub>| = 2 ({a<sub>0</sub>, a<sub>2</sub>}), 1 swap left',
      detL: 'Step 1: Monotone duplex potential |A1(phi)| strictly increases',
      detV: 'Swapping buckets on (a<sub>1</sub>, b<sub>0</sub>) and (a<sub>2</sub>, b<sub>0</sub>) preserves deg<sub>B</sub> &le; 1 in every bucket while promoting a<sub>2</sub> into A<sub>1</sub>(&phi;) (both edges in G<sub>1</sub>). One remaining collision sits at hub b<sub>2</sub>: single vertex a<sub>1</sub> has (a<sub>1</sub>, b<sub>2</sub>) in G<sub>0</sub> and (a<sub>1</sub>, b<sub>0</sub>) in G<sub>2</sub>, matching single leaf (a<sub>4</sub>, b<sub>2</sub>) in G<sub>2</sub>.'
    },
    {
      pill: 'Step 2: Maximal 2q = 6',
      phi: [0, 0, 2, 2, 1, 1, 2, 1, 0],
      cols: [0, 1, 4, 5, 2, 3, 4, 2, 0],
      duplex: [0, 1, 2],
      swapPair: [],
      swapHub: -1,
      badge: '|A1(phi)| = 3 (local maximum)',
      rightBadge: '6 colors {0..5}, 0 conflicts',
      verdict: 'Strong 6-coloring verified: duplex pairs take {2i, 2i+1}, single edges isolated',
      valid: 'true',
      k3: '|A<sub>1</sub>| = 3 ({a<sub>0</sub>, a<sub>1</sub>, a<sub>2</sub>}), 0 conflicts',
      detL: 'Step 2: Duplex-maximal B-singular buckets split cleanly into 2q = 6 colors',
      detV: 'At a duplex-maximal partition &phi; (<code>Finset.max&prime;_mem</code> in <code>StrongEdge/Nakprasit2Delta.lean</code>), no single edge shares a bucket with any edge of its B-mates. Each duplex pair in bucket G<sub>i</sub> takes {2i, 2i + 1}, and each single edge sees at most one duplex conflict at its other endpoint, coloring all 9 edges in 2q = 6 = &lfloor;5<sup>2</sup> / 4&rfloor; colors.'
    }
  ];

  const CORE_CASES = [
    {
      key: 'goct',
      pill: 'G<sub>oct</sub> core (cf = 16)',
      state: 'G-oct girth-6 core (18 + 18 vertices, 60 edges) / Ore-degree 7, target K = 12',
      verdict: 'Survives greedy & star peels outside min(Delta_A, Delta_B) <= 3; strongly 12-colorable',
      valid: 'true',
      leftTitle: 'Local girth-6 conflict tree in G<sub>oct</sub>',
      leftBadge: 'cf(e) = 3 + 2 + 6 + 3 + 2 = 16 &gt; 12',
      rightTitle: 'Bridged Subdiv(K<sub>2,2,2</sub>) block core',
      rightBadge: '36v, 60e, deg in {3, 4}, girth 6',
      k1: 'Ore = 7, K = floor(7<sup>2</sup>/4) = 12',
      k2: 'cf(e) = 16 &gt; 12 (all 60 edges)',
      k3: 'deg in {3, 4}, max deg (4, 4)',
      k4: '<code>strong_colorable_12_of_oreDegree_le_seven_core</code>',
      detL: 'Proposition 5.1: Why [2, 4]-degree cores survive outside min side deg &lt;= 3',
      detV: 'Bridging two copies (A<sub>1</sub>, B<sub>1</sub>) and (B<sub>2</sub>, A<sub>2</sub>) of Subdiv(K<sub>2,2,2</sub>) by a 12-edge midpoint bijection yields a connected girth-6 bipartite core G<sub>oct</sub> on 18 + 18 = 36 vertices and 60 edges with degrees in {3, 4}, &Delta;<sub>A</sub> = &Delta;<sub>B</sub> = 4, and cf(e) = 16 &gt; 12 on every edge. G<sub>oct</sub> is <strong>strongly 12-colorable</strong> (not a counterexample to Conjecture 1.1), illustrating the unresolved [2, 4]-core frontier in Theorem 1.3.'
    },
    {
      key: 'c8',
      pill: 'C<sub>8</sub>[2] blowup (cf = 19)',
      state: 'C8[2] 2-blowup (8 + 8 vertices, 32 edges, 4-regular) / Ore-degree 8, target K = 16',
      verdict: 'L(G)^2 is 19-regular (> 16), S1,2,2-free, and strongly 16-colorable',
      valid: 'true',
      leftTitle: 'C<sub>8</sub>[2] octagon 2-blowup (4-regular)',
      leftBadge: 'S1,2,2-free, 32 edges',
      rightTitle: '4-matching K<sub>2,2</sub> decomposition',
      rightBadge: 'cf(e) = 19 &gt; 16, colored in 16',
      k1: 'Ore = 8, K = floor(8<sup>2</sup>/4) = 16',
      k2: 'cf(e) = 19 &gt; 16 (19-regular L(G)<sup>2</sup>)',
      k3: '4-regular, S<sub>1,2,2</sub>-free',
      k4: '<code>verify_strong_edge_ore.py</code>',
      detL: 'Symmetric 4-regular blowup C8[2] at Ore-degree 8',
      detV: 'Replacing each vertex of C<sub>8</sub> by an independent pair gives a 16-vertex, 32-edge 4-regular bipartite graph with &theta; = 8 (K = 16), no induced S<sub>1,2,2</sub>, and 19-regular conflict graph L(G)<sup>2</sup>. Decomposing the 8 octagon steps into two alternating matchings of four K<sub>2,2</sub> blocks colors all 32 edges in 4 &times; 4 = 16 colors.'
    },
    {
      key: 'k34',
      pill: 'K<sub>3,4</sub> bound (Ore 7)',
      state: 'Complete bipartite K3,4 (3 + 4 vertices, 12 edges) / Ore-degree 7, target K = 12',
      verdict: 'Lower bound attained: L(K3,4)^2 = K12, no strong k-coloring for k < 12',
      valid: 'false',
      leftTitle: 'Balanced complete bipartite K<sub>3,4</sub>',
      leftBadge: '|E| = 12 = floor(7^2 / 4)',
      rightTitle: 'Pairwise conflict clique L(K<sub>3,4</sub>)<sup>2</sup>',
      rightBadge: 'k &lt; 12 impossible by pigeonhole',
      k1: 'Ore = 7, K = floor(7<sup>2</sup>/4) = 12',
      k2: 'cf(e) = 11 (all 12 edges clique)',
      k3: '12 colors required (attains K = 12)',
      k4: '<code>exists_bipartite_sharpness</code>',
      detL: 'Adnan-Wang Equation (1.1) lower-bound witness at odd Ore-degree 7',
      detV: 'In K<sub>3,4</sub> (`balancedCompleteBipartite 7` on `Fin 7`), every pair of distinct edges either shares an endpoint or has endpoints joined across the complete bipartition, so all 12 edges must receive distinct colors (&chi;&prime;<sub>s</sub> = 12 = &lfloor;7<sup>2</sup> / 4&rfloor;).'
    },
    {
      key: 'k44',
      pill: 'K<sub>4,4</sub> bound (Ore 8)',
      state: 'Complete bipartite K4,4 (4 + 4 vertices, 16 edges) / Ore-degree 8, target K = 16',
      verdict: 'Lower bound attained: L(K4,4)^2 = K16, no strong k-coloring for k < 16',
      valid: 'false',
      leftTitle: 'Balanced complete bipartite K<sub>4,4</sub>',
      leftBadge: '|E| = 16 = floor(8^2 / 4)',
      rightTitle: 'Pairwise conflict clique L(K<sub>4,4</sub>)<sup>2</sup>',
      rightBadge: 'k &lt; 16 impossible by pigeonhole',
      k1: 'Ore = 8, K = floor(8<sup>2</sup>/4) = 16',
      k2: 'cf(e) = 15 (all 16 edges clique)',
      k3: '16 colors required (attains K = 16)',
      k4: '<code>exists_bipartite_sharpness</code>',
      detL: 'Adnan-Wang Equation (1.1) lower-bound witness at even Ore-degree 8',
      detV: 'In K<sub>4,4</sub> (`balancedCompleteBipartite 8` on `Fin 8`), every vertex has degree 4 (&theta; = 8) and all 16 edges pairwise conflict in L(K<sub>4,4</sub>)<sup>2</sup> = K<sub>16</sub>, ruling out any strong edge coloring with k &lt; 16 while injective edge numbering achieves 16.'
    }
  ];

  const stateOut = document.getElementById('bseStateOut');
  const verdictOut = document.getElementById('bseVerdictOut');
  const picksEl = document.getElementById('bsePicks');
  const leftTitle = document.getElementById('bseLeftTitle');
  const leftBadge = document.getElementById('bseLeftBadge');
  const leftSvg = document.getElementById('bseLeftSvg');
  const rightTitle = document.getElementById('bseRightTitle');
  const rightBadge = document.getElementById('bseRightBadge');
  const rightSvg = document.getElementById('bseRightSvg');
  const k1L = document.getElementById('bseK1L');
  const k1V = document.getElementById('bseK1V');
  const k2L = document.getElementById('bseK2L');
  const k2V = document.getElementById('bseK2V');
  const k3L = document.getElementById('bseK3L');
  const k3V = document.getElementById('bseK3V');
  const k4L = document.getElementById('bseK4L');
  const k4V = document.getElementById('bseK4V');
  const detL = document.getElementById('bseDetL');
  const detV = document.getElementById('bseDetV');

  let mode = 'star';
  let pick = 0;

  function setRowHighlight(rowKey) {
    for (const tr of root.querySelectorAll('#bseSeqBody tr[data-bse-row]')) {
      if (tr.dataset.bseRow === rowKey) tr.setAttribute('data-current', 'true');
      else tr.removeAttribute('data-current');
    }
  }

  function renderPicks(labels) {
    picksEl.innerHTML = labels.map((lbl, idx) =>
      '<button type="button" class="nnm-pill bse-pill" data-bse-pick="' + idx + '" aria-pressed="' + (idx === pick ? 'true' : 'false') + '">' + lbl + '</button>'
    ).join('');
  }

  function renderStar() {
    renderPicks([
      'Star peel U',
      'Branch x<sub>1</sub>',
      'Branch x<sub>2</sub>',
      'Branch x<sub>3</sub>',
      'Branch x<sub>4</sub>',
      'Branch x<sub>5</sub>'
    ]);
    setRowHighlight('star');

    const sel = pick - 1;
    const lines = [];
    BASE_CHORDS.forEach(ch => {
      const u = ch[0], v = ch[1];
      const pU = HUB_PTS[u], pV = HUB_PTS[v];
      const mx = Math.round((pU[0] + pV[0]) / 2);
      const my = Math.round((pU[1] + pV[1]) / 2);
      const uHit = sel >= 0 && (u === sel + 1);
      const vHit = sel >= 0 && (v === sel + 1);
      lines.push('<line class="' + (uHit ? 'bse-e-conf' : 'bse-e-base') + '" x1="' + pU[0] + '" y1="' + pU[1] + '" x2="' + mx + '" y2="' + my + '"/>');
      lines.push('<line class="' + (vHit ? 'bse-e-conf' : 'bse-e-base') + '" x1="' + mx + '" y1="' + my + '" x2="' + pV[0] + '" y2="' + pV[1] + '"/>');
    });

    for (let i = 0; i < 5; i++) {
      const px = STAR_X[i], pb = HUB_PTS[i + 1], p0 = HUB_PTS[0];
      const outerCls = sel < 0 ? 'bse-e-outer' : (i === sel ? 'bse-e-conf' : 'bse-e-conf');
      const spokeCls = sel < 0 ? 'bse-e-spoke' : (i === sel ? 'bse-e-focus' : 'bse-e-conf');
      lines.push('<line class="' + outerCls + '" x1="' + px[0] + '" y1="' + px[1] + '" x2="' + pb[0] + '" y2="' + pb[1] + '"/>');
      lines.push('<line class="' + spokeCls + '" x1="' + p0[0] + '" y1="' + p0[1] + '" x2="' + px[0] + '" y2="' + px[1] + '"/>');
    }

    const tags = [];
    for (let i = 0; i < 5; i++) {
      if (sel >= 0 && i !== sel) continue;
      const st = SPOKE_TAG[i], ot = OUTER_TAG[i], br = STAR_BRANCHES[i];
      tags.push('<g class="cw-w" data-hit="true"><rect x="' + (st[0] - 10) + '" y="' + (st[1] - 7.5) + '" width="20" height="15"/><text x="' + st[0] + '" y="' + st[1] + '">c' + br.ce + '</text></g>');
      tags.push('<g class="cw-w bse-w-cop"><rect x="' + (ot[0] - 10) + '" y="' + (ot[1] - 7.5) + '" width="20" height="15"/><text x="' + ot[0] + '" y="' + ot[1] + '">c' + br.cf + '</text></g>');
    }

    const verts = [
      '<g class="km-v" data-hi="accent"><circle cx="140" cy="126" r="13.5"/><text x="140" y="126">b0</text></g>'
    ];
    for (let i = 0; i < 5; i++) {
      const px = STAR_X[i];
      const hi = (sel < 0 || i === sel) ? ' data-hi="' + (i === sel ? 'accent' : 'copper') + '"' : '';
      verts.push('<g class="km-v"' + hi + '><circle cx="' + px[0] + '" cy="' + px[1] + '" r="11"/><text x="' + px[0] + '" y="' + px[1] + '">x' + (i + 1) + '</text></g>');
    }
    for (let i = 0; i < 5; i++) {
      const pb = HUB_PTS[i + 1];
      const hi = sel === i ? ' data-hi="copper"' : '';
      verts.push('<g class="km-v"' + hi + '><circle cx="' + pb[0] + '" cy="' + pb[1] + '" r="12"/><text x="' + pb[0] + '" y="' + pb[1] + '">b' + (i + 1) + '</text></g>');
    }

    leftSvg.innerHTML =
      '<title id="bseLeftTitleSvg">Subdivided K6 star peel around hub b0</title>' +
      '<desc id="bseLeftDescSvg">' + (sel < 0 ? 'All five outer legs share color c8 while spokes take distinct colors c1, c0, c2, c4, c6.' : 'Highlighting spoke e' + (sel + 1) + ' = (x' + (sel + 1) + ', b0) and all 13 of its conflicting edges in Subdiv(K6).') + '</desc>' +
      '<g aria-hidden="true">' + lines.join('') + tags.join('') + verts.join('') + '</g>';

    if (sel < 0) {
      stateOut.innerHTML = 'Subdiv(K<sub>6</sub>) (15 + 6 vertices, 30 edges) / Ore-degree 7, target K = 12';
      verdictOut.textContent = 'Strong 12-coloring valid: cf(e) = 13 > 12 on all 30 edges, 0 conflicts';
      verdictOut.setAttribute('data-valid', 'true');
      leftTitle.innerHTML = 'Subdiv(K<sub>6</sub>) star U = {b<sub>0</sub>, x<sub>1</sub>..x<sub>5</sub>}';
      leftBadge.textContent = 'cf(e) = 13 > 12 on all 30 edges';
      leftBadge.setAttribute('data-tone', 'accent');
      rightTitle.textContent = 'Hall SDR lift on palette {0..11}';
      rightBadge.innerHTML = '|C<sub>f</sub>| = 1 &lt;= 4, 5 spokes matched';
      rightBadge.setAttribute('data-tone', 'accent');

      const rows = STAR_BRANCHES.map((br, i) => {
        const y = 26 + i * 38;
        return '<g class="a289-row" data-state="ok"><rect x="12" y="' + y + '" width="256" height="32"/><text x="19" y="' + (y + 16) + '">x' + (i + 1) + ': S' + (i + 1) + '={' + br.s.join(',') + '}</text><text class="a289-r" x="261" y="' + (y + 16) + '">f' + (i + 1) + ':c' + br.cf + ' / e' + (i + 1) + ':c' + br.ce + '</text></g>';
      }).join('');
      rightSvg.innerHTML =
        '<title id="bseRightTitleSvg">Hall SDR lift across all five branches x1 through x5</title>' +
        '<desc id="bseRightDescSvg">Each branch avoids its 4 hub colors Si and shared outer color c8, leaving 7 colors for the 5 spokes.</desc>' +
        '<text class="pc-rail-lbl" x="12" y="18">Subdiv(K5) base uses {0..7}; outer legs take Cf = {8}</text>' +
        '<g aria-hidden="true">' + rows + '</g>' +
        '<text class="pc-rail-lbl" x="12" y="232">Spoke pool {0..11} \\ (Si U {8}) has 7 &gt;= 5 colors each</text>';

      k1L.textContent = 'Ore-degree / K';
      k1V.innerHTML = 'Ore = 7, K = floor(7<sup>2</sup>/4) = 12';
      k2L.textContent = 'Conflict degree';
      k2V.textContent = 'cf(e) = 13 > 12 (all 30 edges)';
      k3L.textContent = 'Peel / Hall lift';
      k3V.innerHTML = '|C<sub>f</sub>| = 1 ({8}), SDR [1, 0, 2, 4, 6]';
      k4L.textContent = 'Lean theorem';
      k4V.innerHTML = '<code>adnan_wang_of_min_part_maxDegree_le_three_main</code>';
      detL.textContent = 'Why naive greedy edge deletion stalls while star Hall peeling succeeds';
      detV.innerHTML = 'Every edge of Subdiv(K<sub>6</sub>) (&Delta;<sub>A</sub> = 2, &Delta;<sub>B</sub> = 5, &theta; = 7) conflicts with 13 other edges, exceeding the 12-color budget &lfloor;7<sup>2</sup> / 4&rfloor; = 12. Deleting U = {b<sub>0</sub>} &cup; {x<sub>1</sub>..x<sub>5</sub>} leaves Subdiv(K<sub>5</sub>), which 1-swap (2, 4) colors in {0..7}; assigning shared color 8 to the five disjoint outer legs f<sub>1</sub>..f<sub>5</sub> (|C<sub>f</sub>| = 1 &le; 4) leaves 7 &ge; 5 free colors per spoke e<sub>i</sub> for a conflict-free Hall SDR [1, 0, 2, 4, 6].';
    } else {
      const br = STAR_BRANCHES[sel];
      const idx = sel + 1;
      stateOut.innerHTML = 'Subdiv(K<sub>6</sub>) Branch x<sub>' + idx + '</sub>: spoke e<sub>' + idx + '</sub> = (x<sub>' + idx + '</sub>, b<sub>0</sub>) -&gt; c' + br.ce + ', leg f<sub>' + idx + '</sub> = (x<sub>' + idx + '</sub>, b<sub>' + idx + '</sub>) -&gt; c' + br.cf;
      verdictOut.textContent = '13 conflicting edges highlighted: 4 spokes + 4 legs + 1 mate + 4 at b' + idx + ' = 13';
      verdictOut.setAttribute('data-valid', 'true');
      leftTitle.innerHTML = 'Spoke e<sub>' + idx + '</sub> &amp; its 13 L(G)<sup>2</sup> conflicts';
      leftBadge.textContent = '4 + 1 + 4 + 4 = 13 > 12 conflicts';
      leftBadge.setAttribute('data-tone', 'copper');
      rightTitle.innerHTML = 'Palette {0..11} at branch x<sub>' + idx + '</sub>';
      rightBadge.textContent = 'e' + idx + ' = c' + br.ce + ', f' + idx + ' = c' + br.cf;
      rightBadge.setAttribute('data-tone', 'accent');

      const sSet = new Set(br.s);
      const cells = [];
      for (let c = 0; c < 12; c++) {
        const col = c % 4, row = Math.floor(c / 4);
        const x = 16 + col * 64, y = 34 + row * 46;
        let st = 'omit', role = 'free';
        if (c === br.ce) { st = 'ok'; role = 'spoke'; }
        else if (c === br.cf) { st = 'bad'; role = 'Cf leg'; }
        else if (sSet.has(c)) { st = 'bad'; role = 'in S' + idx; }
        cells.push('<g class="pc-box" data-state="' + st + '"><rect x="' + x + '" y="' + y + '" width="56" height="36"/><text x="' + (x + 28) + '" y="' + (y + 13) + '">c' + c + '</text><text x="' + (x + 28) + '" y="' + (y + 26) + '">' + role + '</text></g>');
      }
      rightSvg.innerHTML =
        '<title id="bseRightTitleSvg">Twelve-color availability grid for branch x' + idx + '</title>' +
        '<desc id="bseRightDescSvg">Colors in S' + idx + ' = {' + br.s.join(', ') + '} are blocked at hub b' + idx + ', c8 colors outer leg f' + idx + ', and c' + br.ce + ' colors spoke e' + idx + '.</desc>' +
        '<text class="pc-rail-lbl" x="16" y="20">12-color slot status for spoke e' + idx + ' and leg f' + idx + '</text>' +
        '<g aria-hidden="true">' + cells.join('') + '</g>' +
        '<line class="pc-sep" x1="16" y1="182" x2="264" y2="182"/>' +
        '<text class="pc-rail-lbl" x="16" y="202">S' + idx + ' at b' + idx + ': {' + br.s.join(', ') + '} (4 blocked)</text>' +
        '<text class="pc-rail-lbl" x="16" y="222">M' + idx + ' for f' + idx + ': {' + br.m.join(', ') + '} -&gt; pick c8</text>';

      k1L.textContent = 'Active branch';
      k1V.innerHTML = 'x<sub>' + idx + '</sub> between b<sub>0</sub> and b<sub>' + idx + '</sub>';
      k2L.textContent = 'Hub colors S' + idx;
      k2V.textContent = '{' + br.s.join(', ') + '} (|S' + idx + '| = 4)';
      k3L.textContent = 'Assigned pair';
      k3V.innerHTML = 'f<sub>' + idx + '</sub> -&gt; c' + br.cf + ', e<sub>' + idx + '</sub> -&gt; c' + br.ce;
      k4L.textContent = 'Lean module';
      k4V.innerHTML = '<code>StrongEdge/StarLeavesT1.lean</code>';
      detL.innerHTML = 'Conflict anatomy at spoke e<sub>' + idx + '</sub> = (x<sub>' + idx + '</sub>, b<sub>0</sub>)';
      detV.innerHTML = 'Spoke e<sub>' + idx + '</sub> conflicts with 4 sibling spokes at b<sub>0</sub>, 4 outer legs f<sub>j</sub> (j &ne; ' + idx + '), its own leg f<sub>' + idx + '</sub>, and 4 Subdiv(K<sub>5</sub>) edges at b<sub>' + idx + '</sub> (13 total). Because f<sub>1</sub>..f<sub>5</sub> reuse color 8 instead of spending 5 distinct colors, 12 &minus; 4 &minus; 1 = 7 colors remain open for e<sub>' + idx + '</sub>.';
    }
  }

  function renderSwap() {
    if (pick > 2) pick = 0;
    renderPicks(SWAP_STEPS.map(s => s.pill));
    setRowHighlight('swap');
    const st = SWAP_STEPS[pick];
    const dupSet = new Set(st.duplex);
    const swSet = new Set(st.swapPair);

    const aPts = [0, 1, 2, 3, 4].map(i => [66, 34 + i * 45]);
    const bPts = [0, 1, 2].map(j => [214, 56 + j * 68]);

    const lines = [];
    const tags = [];
    SWAP_EDGES.forEach((e, idx) => {
      const pa = aPts[e[0]], pb = bPts[e[1]];
      const isSw = swSet.has(idx);
      const isDup = dupSet.has(e[0]);
      const cls = isSw ? 'bse-e-conf' : (isDup ? 'bse-e-spoke' : 'bse-e-base');
      lines.push('<line class="' + cls + '" x1="' + pa[0] + '" y1="' + pa[1] + '" x2="' + pb[0] + '" y2="' + pb[1] + '"/>');
      const t = 0.34 + (idx % 3) * 0.16;
      const tx = Math.round(pa[0] + (pb[0] - pa[0]) * t);
      const ty = Math.round(pa[1] + (pb[1] - pa[1]) * t);
      const lbl = st.cols ? ('c' + st.cols[idx]) : ('G' + st.phi[idx]);
      const wCls = isSw ? 'cw-w bse-w-cop' : (isDup ? 'cw-w' : 'cw-w');
      const hit = (isDup && !isSw) ? ' data-hit="true"' : '';
      tags.push('<g class="' + wCls + '"' + hit + '><rect x="' + (tx - 11) + '" y="' + (ty - 7.5) + '" width="22" height="15"/><text x="' + tx + '" y="' + ty + '">' + lbl + '</text></g>');
    });

    const verts = [];
    aPts.forEach((p, i) => {
      const hi = dupSet.has(i) ? ' data-hi="accent"' : '';
      verts.push('<g class="km-v"' + hi + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12"/><text x="' + p[0] + '" y="' + p[1] + '">a' + i + '</text></g>');
    });
    bPts.forEach((p, j) => {
      const hi = st.swapHub === j ? ' data-hi="copper"' : '';
      verts.push('<g class="km-v"' + hi + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="12.5"/><text x="' + p[0] + '" y="' + p[1] + '">b' + j + '</text></g>');
    });

    leftSvg.innerHTML =
      '<title id="bseLeftTitleSvg">Bipartite (2, 3) witness under 1-swap bucket optimization</title>' +
      '<desc id="bseLeftDescSvg">Five A-vertices of degree at most 2 and three B-vertices of degree 3 across 9 edges.</desc>' +
      '<text class="pc-rail-lbl" x="36" y="16">Part A (deg &lt;= 2)</text>' +
      '<text class="pc-rail-lbl" x="174" y="16">Part B (deg &lt;= 3)</text>' +
      '<g aria-hidden="true">' + lines.join('') + tags.join('') + verts.join('') + '</g>';

    const bucketRows = [0, 1, 2].map(bi => {
      const y = 30 + bi * 64;
      const members = [];
      SWAP_EDGES.forEach((e, idx) => {
        if (st.phi[idx] === bi) {
          members.push('(a' + e[0] + ',b' + e[1] + ')' + (st.cols ? ':c' + st.cols[idx] : ''));
        }
      });
      const dupHere = [0, 1, 2, 3, 4].filter(a => {
        const inc = SWAP_EDGES.map((e, idx) => [e, idx]).filter(x => x[0][0] === a);
        return inc.length === 2 && st.phi[inc[0][1]] === bi && st.phi[inc[1][1]] === bi;
      });
      const tag = dupHere.length ? ('duplex a' + dupHere.join(',')) : 'singles only';
      return '<g class="a289-row" data-state="' + (dupHere.length ? 'ok' : 'rem') + '"><rect x="12" y="' + y + '" width="256" height="52"/>' +
        '<text x="19" y="' + (y + 17) + '">Bucket G' + bi + ' {c' + (2 * bi) + ', c' + (2 * bi + 1) + '}</text>' +
        '<text class="a289-r" x="261" y="' + (y + 17) + '">' + tag + '</text>' +
        '<text x="19" y="' + (y + 37) + '">' + members.join('  ') + '</text></g>';
    }).join('');

    rightSvg.innerHTML =
      '<title id="bseRightTitleSvg">Three B-singular buckets G0, G1, G2</title>' +
      '<desc id="bseRightDescSvg">Each bucket has maximum B-degree 1 and splits into two strong edge colors {2i, 2i+1}.</desc>' +
      '<text class="pc-rail-lbl" x="12" y="18">q = 3 B-singular buckets (B-degree &lt;= 1 in each Gi)</text>' +
      '<g aria-hidden="true">' + bucketRows + '</g>' +
      '<text class="pc-rail-lbl" x="12" y="234">Total budget: 2q = 6 = floor(5^2 / 4) colors</text>';

    stateOut.textContent = '(2, 3) B-singular witness (5 + 3 vertices, 9 edges) / Ore-degree 5, target K = 6';
    verdictOut.textContent = st.verdict;
    verdictOut.setAttribute('data-valid', st.valid);
    leftTitle.innerHTML = 'Bipartite (2, 3) graph (' + st.pill + ')';
    leftBadge.textContent = st.badge;
    leftBadge.setAttribute('data-tone', 'accent');
    rightTitle.textContent = 'B-singular buckets G0, G1, G2';
    rightBadge.textContent = st.rightBadge;
    rightBadge.setAttribute('data-tone', st.cols ? 'accent' : 'copper');

    k1L.textContent = 'Ore-degree / K';
    k1V.innerHTML = 'Ore = 5, K = floor(5<sup>2</sup>/4) = 6';
    k2L.textContent = 'Side degrees';
    k2V.innerHTML = 'deg<sub>A</sub> = 2, deg<sub>B</sub> = q = 3';
    k3L.textContent = 'Duplex count';
    k3V.innerHTML = st.k3;
    k4L.textContent = 'Lean theorem';
    k4V.innerHTML = '<code>adnan_wang_of_min_part_maxDegree_le_two</code>';
    detL.innerHTML = st.detL;
    detV.innerHTML = st.detV;
  }

  function renderCore() {
    if (pick >= CORE_CASES.length) pick = 0;
    renderPicks(CORE_CASES.map(c => c.pill));
    const c = CORE_CASES[pick];
    setRowHighlight(c.key === 'k44' ? 'k34' : c.key);

    stateOut.textContent = c.state;
    verdictOut.textContent = c.verdict;
    verdictOut.setAttribute('data-valid', c.valid);
    leftTitle.innerHTML = c.leftTitle;
    leftBadge.innerHTML = c.leftBadge;
    leftBadge.setAttribute('data-tone', c.valid === 'true' ? 'copper' : 'copper');
    rightTitle.innerHTML = c.rightTitle;
    rightBadge.innerHTML = c.rightBadge;
    rightBadge.setAttribute('data-tone', c.valid === 'true' ? 'accent' : 'copper');

    if (c.key === 'goct') {
      leftSvg.innerHTML =
        '<title id="bseLeftTitleSvg">Local girth-6 conflict tree around an edge of G-oct</title>' +
        '<desc id="bseLeftDescSvg">Focal edge (a1, b1) with degree-4 endpoint a1 and degree-3 endpoint b1 meets 5 incident edges and 11 distance-1 edges for 16 total conflicts.</desc>' +
        '<g aria-hidden="true">' +
        '<line class="bse-e-focus" x1="96" y1="124" x2="184" y2="124"/>' +
        '<line class="bse-e-conf" x1="96" y1="124" x2="44" y2="52"/><line class="bse-e-conf" x1="96" y1="124" x2="36" y2="124"/><line class="bse-e-conf" x1="96" y1="124" x2="44" y2="196"/>' +
        '<line class="bse-e-conf" x1="184" y1="124" x2="234" y2="68"/><line class="bse-e-conf" x1="184" y1="124" x2="234" y2="180"/>' +
        '<line class="bse-e-conf" x1="44" y1="52" x2="18" y2="34"/><line class="bse-e-conf" x1="44" y1="52" x2="18" y2="66"/>' +
        '<line class="bse-e-conf" x1="36" y1="124" x2="14" y2="110"/><line class="bse-e-conf" x1="36" y1="124" x2="14" y2="138"/>' +
        '<line class="bse-e-conf" x1="44" y1="196" x2="18" y2="182"/><line class="bse-e-conf" x1="44" y1="196" x2="18" y2="214"/>' +
        '<line class="bse-e-conf" x1="234" y1="68" x2="262" y2="46"/><line class="bse-e-conf" x1="234" y1="68" x2="262" y2="68"/><line class="bse-e-conf" x1="234" y1="68" x2="262" y2="90"/>' +
        '<line class="bse-e-conf" x1="234" y1="180" x2="262" y2="164"/><line class="bse-e-conf" x1="234" y1="180" x2="262" y2="196"/>' +
        '<g class="km-v" data-hi="accent"><circle cx="96" cy="124" r="13"/><text x="96" y="124">a1</text></g>' +
        '<g class="km-v" data-hi="accent"><circle cx="184" cy="124" r="13"/><text x="184" y="124">b1</text></g>' +
        '<g class="km-v" data-hi="copper"><circle cx="44" cy="52" r="10.5"/><text x="44" y="52">3</text></g>' +
        '<g class="km-v" data-hi="copper"><circle cx="36" cy="124" r="10.5"/><text x="36" y="124">3</text></g>' +
        '<g class="km-v" data-hi="copper"><circle cx="44" cy="196" r="10.5"/><text x="44" y="196">3</text></g>' +
        '<g class="km-v" data-hi="copper"><circle cx="234" cy="68" r="10.5"/><text x="234" y="68">4</text></g>' +
        '<g class="km-v" data-hi="copper"><circle cx="234" cy="180" r="10.5"/><text x="234" y="180">3</text></g>' +
        '<text class="pc-rail-lbl" x="76" y="234">Girth 6: 0 four-cycles, all 16 distinct</text>' +
        '</g>';

      rightSvg.innerHTML =
        '<title id="bseRightTitleSvg">Block architecture of the 36-vertex, 60-edge core G-oct</title>' +
        '<desc id="bseRightDescSvg">Two Subdiv(K2,2,2) blocks of 24 edges each joined by a 12-edge midpoint bijection between B1 and A2.</desc>' +
        '<text class="pc-rail-lbl" x="12" y="18">Two Subdiv(K2,2,2) copies + 12-edge bridge</text>' +
        '<g aria-hidden="true">' +
        '<g class="a289-row" data-state="ok"><rect x="12" y="28" width="256" height="44"/><text x="19" y="43">Block 1: A1(6, d=4) - B1(12, d=3)</text><text class="a289-r" x="261" y="61">24 edges</text></g>' +
        '<g class="a289-row" data-state="rem"><rect x="12" y="80" width="256" height="44"/><text x="19" y="95">Bridge: B1(12) &lt;-&gt; A2(12) match</text><text class="a289-r" x="261" y="113">12 edges</text></g>' +
        '<g class="a289-row" data-state="ok"><rect x="12" y="132" width="256" height="44"/><text x="19" y="147">Block 2: A2(12, d=3) - B2(6, d=4)</text><text class="a289-r" x="261" y="165">24 edges</text></g>' +
        '</g>' +
        '<line class="pc-sep" x1="12" y1="188" x2="268" y2="188"/>' +
        '<text class="pc-rail-lbl" x="12" y="208">Every edge has d(a)+d(b) = 7 and cf(e) = 16 &gt; 12</text>' +
        '<text class="pc-rail-lbl" x="12" y="228">Strongly 12-colorable (not a counterexample)</text>';
    } else if (c.key === 'c8') {
      const bagPts = [];
      for (let k = 0; k < 8; k++) {
        const ang = -Math.PI / 2 + k * (Math.PI / 4);
        for (const r of [64, 94]) {
          bagPts.push([Math.round(140 + r * Math.cos(ang)), Math.round(124 + r * Math.sin(ang)), k]);
        }
      }
      const lines = [];
      for (let k = 0; k < 8; k++) {
        const nk = (k + 1) % 8;
        for (const u of [2 * k, 2 * k + 1]) {
          for (const v of [2 * nk, 2 * nk + 1]) {
            const cls = (k % 2 === 0) ? 'bse-e-spoke' : 'bse-e-outer';
            lines.push('<line class="' + cls + '" x1="' + bagPts[u][0] + '" y1="' + bagPts[u][1] + '" x2="' + bagPts[v][0] + '" y2="' + bagPts[v][1] + '"/>');
          }
        }
      }
      const dots = bagPts.map(p =>
        '<g class="km-v" data-hi="' + (p[2] % 2 === 0 ? 'accent' : 'copper') + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="7.5"/></g>'
      ).join('');
      leftSvg.innerHTML =
        '<title id="bseLeftTitleSvg">Sixteen-vertex 2-blowup C8[2]</title>' +
        '<desc id="bseLeftDescSvg">Eight vertex pairs around an octagon with complete K2,2 connections between adjacent pairs.</desc>' +
        '<g aria-hidden="true">' + lines.join('') + dots + '</g>';

      rightSvg.innerHTML =
        '<title id="bseRightTitleSvg">Sixteen-color decomposition of C8[2]</title>' +
        '<desc id="bseRightDescSvg">Alternating octagon steps form two independent sets of four K2,2 blocks, using 8 + 8 = 16 colors.</desc>' +
        '<text class="pc-rail-lbl" x="12" y="18">32 edges, 4-regular, L(G)^2 is 19-regular</text>' +
        '<g aria-hidden="true">' +
        '<g class="a289-row" data-state="ok"><rect x="12" y="30" width="256" height="52"/><text x="19" y="48">Even steps: 4 disjoint K2,2 blocks</text><text x="19" y="68">2 matchings x 4 colors = 8 colors</text></g>' +
        '<g class="a289-row" data-state="ok"><rect x="12" y="92" width="256" height="52"/><text x="19" y="110">Odd steps: 4 disjoint K2,2 blocks</text><text x="19" y="130">2 matchings x 4 colors = 8 colors</text></g>' +
        '<g class="a289-row" data-state="rem"><rect x="12" y="154" width="256" height="44"/><text x="19" y="176">Every edge: 3+4+4+4+4 = 19 conflicts</text></g>' +
        '</g>' +
        '<text class="pc-rail-lbl" x="12" y="226">8 + 8 = 16 = floor(8^2 / 4) strong colors</text>';
    } else {
      const p = c.key === 'k34' ? 3 : 4;
      const q = 4;
      const m = p * q;
      const theta = p + q;
      const aPts = Array.from({ length: p }, (_, i) => [68, Math.round(124 + (i - (p - 1) / 2) * 52)]);
      const bPts = Array.from({ length: q }, (_, j) => [212, Math.round(124 + (j - (q - 1) / 2) * 48)]);
      const lines = [];
      aPts.forEach(pa => bPts.forEach(pb => {
        lines.push('<line class="bse-e-conf" x1="' + pa[0] + '" y1="' + pa[1] + '" x2="' + pb[0] + '" y2="' + pb[1] + '"/>');
      }));
      const verts = [];
      aPts.forEach((pt, i) => verts.push('<g class="km-v" data-hi="copper"><circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="12"/><text x="' + pt[0] + '" y="' + pt[1] + '">a' + i + '</text></g>'));
      bPts.forEach((pt, j) => verts.push('<g class="km-v" data-hi="copper"><circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="12"/><text x="' + pt[0] + '" y="' + pt[1] + '">b' + j + '</text></g>'));
      leftSvg.innerHTML =
        '<title id="bseLeftTitleSvg">Complete bipartite graph K' + p + ',' + q + '</title>' +
        '<desc id="bseLeftDescSvg">All ' + m + ' edges pairwise conflict, requiring ' + m + ' distinct strong colors.</desc>' +
        '<g aria-hidden="true">' + lines.join('') + verts.join('') + '</g>';

      const cells = [];
      for (let eIdx = 0; eIdx < m; eIdx++) {
        const col = eIdx % 4, row = Math.floor(eIdx / 4);
        const x = 16 + col * 64, y = 34 + row * 40;
        cells.push('<g class="pc-box" data-state="bad"><rect x="' + x + '" y="' + y + '" width="56" height="32"/><text x="' + (x + 28) + '" y="' + (y + 16) + '">e' + eIdx + ':c' + eIdx + '</text></g>');
      }
      rightSvg.innerHTML =
        '<title id="bseRightTitleSvg">Clique color assignment on K' + p + ',' + q + '</title>' +
        '<desc id="bseRightDescSvg">Every edge receives its own color c0 through c' + (m - 1) + '.</desc>' +
        '<text class="pc-rail-lbl" x="16" y="20">All ' + m + ' edges conflict pairwise (L(G)^2 = K' + m + ')</text>' +
        '<g aria-hidden="true">' + cells.join('') + '</g>' +
        '<text class="pc-rail-lbl" x="16" y="222">floor(' + theta + '^2 / 4) = ' + m + ' colors required &amp; sufficient</text>';
    }

    k1L.textContent = 'Ore-degree / K';
    k1V.innerHTML = c.k1;
    k2L.textContent = 'Conflict degree';
    k2V.innerHTML = c.k2;
    k3L.textContent = 'Structure';
    k3V.innerHTML = c.k3;
    k4L.textContent = 'Lean / script';
    k4V.innerHTML = c.k4;
    detL.innerHTML = c.detL;
    detV.innerHTML = c.detV;
  }

  function render() {
    for (const btn of root.querySelectorAll('[data-bse-mode]')) {
      btn.setAttribute('aria-pressed', btn.dataset.bseMode === mode ? 'true' : 'false');
    }
    if (mode === 'star') renderStar();
    else if (mode === 'swap') renderSwap();
    else renderCore();
  }

  root.addEventListener('click', function (ev) {
    const mBtn = ev.target.closest('[data-bse-mode]');
    if (mBtn) {
      mode = mBtn.dataset.bseMode;
      pick = 0;
      render();
      return;
    }
    const pBtn = ev.target.closest('[data-bse-pick]');
    if (pBtn) {
      pick = Number(pBtn.dataset.bsePick);
      render();
    }
  });

  root.addEventListener('keydown', function (ev) {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(ev.key)) return;
    const inModes = ev.target.closest('.bse-modes');
    const inPicks = ev.target.closest('#bsePicks');
    if (!inModes && !inPicks) return;
    const list = [...(inModes || inPicks).querySelectorAll('button')];
    const idx = list.indexOf(ev.target);
    if (idx < 0) return;
    ev.preventDefault();
    let nxt = idx;
    if (ev.key === 'ArrowRight') nxt = (idx + 1) % list.length;
    else if (ev.key === 'ArrowLeft') nxt = (idx - 1 + list.length) % list.length;
    else if (ev.key === 'Home') nxt = 0;
    else if (ev.key === 'End') nxt = list.length - 1;
    const isModes = Boolean(inModes);
    list[nxt].click();
    const fresh = [...(isModes ? root.querySelector('.bse-modes') : picksEl).querySelectorAll('button')];
    if (fresh[nxt]) fresh[nxt].focus();
  });
})();
