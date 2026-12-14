(function () {
  const root = document.getElementById('km-workbench');
  if (!root) return;

  const CAT = [1, 1, 2, 5, 14, 42, 132, 429, 1430];
  const GNAMES = { 4: 'Square', 5: 'Pentagon', 6: 'Hexagon', 7: 'Heptagon', 8: 'Octagon', 9: 'Enneagon', 10: 'Decagon' };
  const EKR_NODES = { 4: 1, 5: 3, 6: 11, 7: 30, 8: 97, 9: 297, 10: 942 };
  const ORBITS = { 4: 1, 5: 1, 6: 3, 7: 4, 8: 12, 9: 27, 10: 82 };

  const stateOut = document.getElementById('kmStateOut');
  const verdictOut = document.getElementById('kmVerdictOut');
  const ordersEl = document.getElementById('kmOrders');
  const picksEl = document.getElementById('kmPicks');
  const leftTitle = document.getElementById('kmLeftTitle');
  const leftBadge = document.getElementById('kmLeftBadge');
  const leftSvg = document.getElementById('kmLeftSvg');
  const rightTitle = document.getElementById('kmRightTitle');
  const rightBadge = document.getElementById('kmRightBadge');
  const rightSvg = document.getElementById('kmRightSvg');
  const k1L = document.getElementById('kmK1L');
  const k1V = document.getElementById('kmK1V');
  const k2L = document.getElementById('kmK2L');
  const k2V = document.getElementById('kmK2V');
  const k3L = document.getElementById('kmK3L');
  const k3V = document.getElementById('kmK3V');
  const k4L = document.getElementById('kmK4L');
  const k4V = document.getElementById('kmK4V');
  const detL = document.getElementById('kmDetL');
  const detV = document.getElementById('kmDetV');

  let mode = 'hm';
  let n = 8;
  let pick = 'overview';

  function fmt(x) {
    return x.toLocaleString('en-US');
  }

  function crosses(c, d) {
    return (c[0] < d[0] && d[0] < c[1] && c[1] < d[1]) || (d[0] < c[0] && c[0] < d[1] && d[1] < c[1]);
  }

  function allChords(m) {
    const out = [];
    for (let a = 0; a < m; a++) {
      for (let b = a + 2; b < m; b++) {
        if (a === 0 && b === m - 1) continue;
        out.push([a, b]);
      }
    }
    return out;
  }

  function fanTriangulation(verts) {
    const out = [];
    const v0 = verts[0];
    for (let i = 2; i < verts.length - 1; i++) {
      const a = Math.min(v0, verts[i]);
      const b = Math.max(v0, verts[i]);
      out.push([a, b]);
    }
    return out;
  }

  function splitSubpolygons(m, a, b) {
    const arc1 = [];
    for (let v = a; v <= b; v++) arc1.push(v);
    const arc2 = [b];
    for (let v = b + 1; v < m; v++) arc2.push(v);
    for (let v = 0; v <= a; v++) arc2.push(v);
    return [arc1, arc2];
  }

  function coords(m) {
    const cx = 140, cy = 126, r = 86;
    const pts = [];
    for (let i = 0; i < m; i++) {
      const ang = -Math.PI / 2 + (2 * Math.PI * i) / m;
      pts.push([Math.round(cx + r * Math.cos(ang)), Math.round(cy + r * Math.sin(ang))]);
    }
    return pts;
  }

  function renderPolygonSvg(svgEl, titleId, descId, cfg) {
    const pts = coords(cfg.n);
    const ringPts = pts.map(p => p[0] + ',' + p[1]).join(' ');
    const polys = (cfg.polys || []).map(pl => {
      const pstr = pl.verts.map(v => pts[v][0] + ',' + pts[v][1]).join(' ');
      return '<polygon class="' + pl.cls + '" points="' + pstr + '"/>';
    }).join('');
    const lines = [];
    for (const c of cfg.cross || []) {
      lines.push('<line class="km-ch-cross" x1="' + pts[c[0]][0] + '" y1="' + pts[c[0]][1] + '" x2="' + pts[c[1]][0] + '" y2="' + pts[c[1]][1] + '"/>');
    }
    for (const c of cfg.sample || []) {
      lines.push('<line class="km-ch-sample" x1="' + pts[c[0]][0] + '" y1="' + pts[c[0]][1] + '" x2="' + pts[c[1]][0] + '" y2="' + pts[c[1]][1] + '"/>');
    }
    for (const c of cfg.copperMain || []) {
      lines.push('<line class="km-ch-copper" x1="' + pts[c[0]][0] + '" y1="' + pts[c[0]][1] + '" x2="' + pts[c[1]][0] + '" y2="' + pts[c[1]][1] + '"/>');
    }
    for (const c of cfg.main || []) {
      lines.push('<line class="km-ch-main" x1="' + pts[c[0]][0] + '" y1="' + pts[c[0]][1] + '" x2="' + pts[c[1]][0] + '" y2="' + pts[c[1]][1] + '"/>');
    }
    const hiAccent = new Set(cfg.hiAccent || []);
    const hiCopper = new Set(cfg.hiCopper || []);
    const vr = cfg.n >= 9 ? 11.5 : 13;
    const verts = pts.map((p, idx) => {
      const hi = hiAccent.has(idx) ? ' data-hi="accent"' : (hiCopper.has(idx) ? ' data-hi="copper"' : '');
      return '<g class="km-v"' + hi + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + vr + '"/><text x="' + p[0] + '" y="' + p[1] + '">' + idx + '</text></g>';
    }).join('');
    svgEl.innerHTML =
      '<title id="' + titleId + '">' + cfg.title + '</title>' +
      '<desc id="' + descId + '">' + cfg.desc + '</desc>' +
      polys +
      '<polygon class="km-ring-poly" points="' + ringPts + '"/>' +
      '<g aria-hidden="true">' + lines.join('') + '</g>' +
      '<g class="km-verts" aria-hidden="true">' + verts + '</g>';
  }

  function earStarPanel(m) {
    const ear = [0, 2];
    const cr = allChords(m).filter(c => crosses(ear, c));
    const [a1, a2] = splitSubpolygons(m, 0, 2);
    const samp = fanTriangulation(a2);
    return {
      n: m,
      title: GNAMES[m] + ' ear-star on chord (0, 2) of size ' + fmt(CAT[m - 3]),
      desc: 'Convex ' + m + '-gon showing ear chord (0, 2) slicing triangle (0, 1, 2), ' + cr.length + ' crossed chords from vertex 1 excluded, and a sample completion of the remaining ' + (m - 1) + '-gon.',
      polys: [{ verts: a1, cls: 'km-poly-accent' }],
      cross: cr,
      sample: samp,
      main: [ear],
      hiAccent: [0, 2],
      hiCopper: [1]
    };
  }

  const HM_DATA = {
    6: {
      hmText: '4 (companion)',
      thm: 'KalaiMeagher/Companions.lean',
      verdict: 'HM(6) = 4 < 5 = C<sub>3</sub> (attained by 2-of-3 alternating ears)',
      picks: [
        { id: 'overview', label: '3-ear overview (4)', rightHead: '2-of-3 ears HM(6)', rightBadge: '4 < 5 = C<sub>3</sub>', tone: 'accent',
          main: [[0, 2], [2, 4], [0, 4]], cross: [[2, 5], [0, 3], [1, 4]], sample: [],
          polys: [{ verts: [0, 2, 4], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4], hiCopper: [],
          det: 'On the hexagon (n = 6), no non-star family exists for n = 4, 5, and non-star intersecting families start at HM(6) = 4 &lt; 5 = C<sub>3</sub> (upper bound in <code>open-math-agents</code> <code>mo-114646.R3.lean</code>, paired with an unselected Lean 4 witness companion). Taking triangulations with at least two of the three alternating ears (0, 2), (2, 4), (0, 4) yields 1 central triangle plus 3 single-omission fans = 4 triangulations.' },
        { id: 'm1', label: 'Omit (0, 4) via (2, 5)', rightHead: 'Witness T1 (omits (0, 4))', rightBadge: '{(0,2),(2,4),(2,5)}', tone: 'accent',
          main: [[0, 2], [2, 4]], copperMain: [[2, 5]], cross: [[0, 4]], sample: [],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [2, 3, 4], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4], hiCopper: [5],
          det: 'Member T<sub>1</sub> = {(0, 2), (2, 4), (2, 5)} keeps ears (0, 2) and (2, 4) while diagonal (2, 5) crosses and excludes (0, 4).' },
        { id: 'm2', label: 'Omit (2, 4) via (0, 3)', rightHead: 'Witness T2 (omits (2, 4))', rightBadge: '{(0,2),(0,4),(0,3)}', tone: 'accent',
          main: [[0, 2], [0, 4]], copperMain: [[0, 3]], cross: [[2, 4]], sample: [],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [0, 4, 5], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4], hiCopper: [3],
          det: 'Member T<sub>2</sub> = {(0, 2), (0, 4), (0, 3)} keeps ears (0, 2) and (0, 4) while diagonal (0, 3) crosses (2, 4); T<sub>1</sub> &cap; T<sub>2</sub> = {(0, 2)}.' },
        { id: 'm3', label: 'Omit (0, 2) via (1, 4)', rightHead: 'Witness T3 (omits (0, 2))', rightBadge: '{(2,4),(0,4),(1,4)}', tone: 'accent',
          main: [[2, 4], [0, 4]], copperMain: [[1, 4]], cross: [[0, 2]], sample: [],
          polys: [{ verts: [2, 3, 4], cls: 'km-poly-accent' }, { verts: [0, 4, 5], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4], hiCopper: [1],
          det: 'Member T<sub>3</sub> = {(2, 4), (0, 4), (1, 4)} omits (0, 2) via (1, 4). Together with {(0, 2), (2, 4), (0, 4)}, all four triangulations pairwise share an ear while T<sub>1</sub> &cap; T<sub>2</sub> &cap; T<sub>3</sub> = &empty;.' }
      ]
    },
    7: {
      hmText: '11 (both)',
      thm: 'hilton_milner_seven',
      verdict: 'HM(7) = 11 < 14 = C<sub>4</sub> (near-star & 2-of-3 ears tie; 38 static HM nodes)',
      picks: [
        { id: 'overview', label: 'Near-star W7 (11 = 1 + 10)', rightHead: 'Outlier T0 + 10 star hits', rightBadge: 'HM(7) = 11', tone: 'accent',
          main: [[2, 4], [2, 6], [4, 6]], copperMain: [[1, 6]], cross: [[0, 2]], sample: [],
          polys: [{ verts: [2, 4, 6], cls: 'km-poly-accent' }], hiAccent: [2, 4, 6], hiCopper: [1],
          det: 'On the heptagon (n = 7), HM(7) = 11 &lt; 14 = C<sub>4</sub> is attained both by a 2-of-3 non-crossing ear-majority family and by a single-ear near-star: fix outlier T<sub>0</sub> = {(1, 6), (2, 4), (2, 6), (4, 6)} (where (1, 6) crosses ear (0, 2)), and keep every T &isin; Star<sub>7</sub>((0, 2)) that shares at least one chord of {(2, 4), (2, 6), (4, 6)} with T<sub>0</sub> (14 &minus; 4 = 10 star members, giving 1 + 10 = 11).' },
        { id: 'hit7', label: 'Star hit: (0, 2) + {(2,4),(2,6),(4,6)}', rightHead: 'Included Star((0, 2)) member', rightBadge: 'meets T0 in 3 chords', tone: 'accent',
          main: [[0, 2], [2, 4], [2, 6], [4, 6]], copperMain: [], cross: [[1, 6]], sample: [],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [2, 4, 6], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4, 6], hiCopper: [],
          det: 'Ten of the 14 triangulations in Star<sub>7</sub>((0, 2)) contain at least one of (2, 4), (2, 6), or (4, 6), so each intersects T<sub>0</sub> while sharing (0, 2) with one another.' },
        { id: 'miss7', label: 'Dropped star fan (avoids T0)', rightHead: 'Excluded from W7 (disjoint from T0)', rightBadge: '4 of 14 dropped', tone: 'copper',
          main: [], copperMain: [[0, 2], [0, 3], [0, 4], [0, 5]], cross: [[1, 6], [2, 4], [2, 6], [4, 6]], sample: [],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-copper' }], hiAccent: [], hiCopper: [0, 2, 3, 4, 5],
          det: 'Four triangulations in Star<sub>7</sub>((0, 2)) miss T<sub>0</sub> completely: three containing (3, 5) that avoid (2, 6), plus the fan {(0, 2), (0, 3), (0, 4), (0, 5)} shown here, leaving 14 &minus; 4 = 10 star members plus T<sub>0</sub>.' }
      ]
    },
    8: {
      hmText: '32 (both)',
      thm: 'hilton_milner_eight',
      verdict: 'HM(8) = 32 < 42 = C<sub>5</sub> (2-of-3 ears & near-star tie)',
      picks: [
        { id: 'overview', label: '3-ear overview (32)', rightHead: '2-of-3 ear majority HM(8)', rightBadge: '32 = HM(8) (< 42)', tone: 'accent',
          main: [[0, 2], [2, 4], [4, 6]], copperMain: [], cross: [[5, 7], [3, 6], [1, 4]], sample: [],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [2, 3, 4], cls: 'km-poly-accent' }, { verts: [4, 5, 6], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4, 6], hiCopper: [],
          det: 'Three pairwise non-crossing ear chords (0, 2), (2, 4), and (4, 6) form a pigeonhole majority system: taking every triangulation with at least two of the three ears gives 5 triangulations with all three plus 3 &middot; 9 = 27 with two, totaling HM(8) = 32 (tying the single-ear near-star 1 + (42 &minus; 11) = 32). Select <strong>Member A</strong>, <strong>B</strong>, or <strong>C</strong> above to see three members whose pairwise intersections are {(0, 2)}, {(2, 4)}, and {(4, 6)} while their three-way intersection is empty.' },
        { id: 'omit46', label: 'Member A: omit (4, 6)', rightHead: 'Member A: keeps (0, 2), (2, 4)', rightBadge: 'blocks (4, 6) via (5, 7)', tone: 'accent',
          main: [[0, 2], [2, 4]], copperMain: [[5, 7]], cross: [[4, 6]], sample: [[0, 5], [2, 5]],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [2, 3, 4], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4], hiCopper: [5, 7],
          det: 'Member A = {(0, 2), (2, 4), (0, 5), (2, 5), (5, 7)} contains two of the three reference ears and uses chord (5, 7) to cross and exclude (4, 6) (9 such triangulations omit (4, 6) alone).' },
        { id: 'omit24', label: 'Member B: omit (2, 4)', rightHead: 'Member B: keeps (0, 2), (4, 6)', rightBadge: 'blocks (2, 4) via (3, 6)', tone: 'accent',
          main: [[0, 2], [4, 6]], copperMain: [[3, 6]], cross: [[2, 4]], sample: [[0, 3], [3, 7]],
          polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [4, 5, 6], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4, 6], hiCopper: [3],
          det: 'Member B = {(0, 2), (4, 6), (0, 3), (3, 6), (3, 7)} keeps (0, 2) and (4, 6) while (3, 6) crosses (2, 4). Member A and Member B intersect in ear (0, 2).' },
        { id: 'omit02', label: 'Member C: omit (0, 2)', rightHead: 'Member C: keeps (2, 4), (4, 6)', rightBadge: 'blocks (0, 2) via (1, 4)', tone: 'accent',
          main: [[2, 4], [4, 6]], copperMain: [[1, 4]], cross: [[0, 2]], sample: [[1, 6], [1, 7]],
          polys: [{ verts: [2, 3, 4], cls: 'km-poly-accent' }, { verts: [4, 5, 6], cls: 'km-poly-accent' }], hiAccent: [2, 4, 6], hiCopper: [1],
          det: 'Member C = {(2, 4), (4, 6), (1, 4), (1, 6), (1, 7)} keeps (2, 4) and (4, 6) while (1, 4) crosses (0, 2). Members A, B, C pairwise share an ear yet satisfy A &cap; B &cap; C = &empty;.' },
        { id: 'near8', label: 'Single-ear near-star (32)', rightHead: 'Single-ear near-star on n = 8', rightBadge: '32 = 1 + 31 (ties HM(8))', tone: 'accent',
          main: [[2, 4], [4, 6], [2, 6], [2, 7]], copperMain: [[1, 7]], cross: [[0, 2]], sample: [],
          polys: [{ verts: [2, 4, 6], cls: 'km-poly-accent' }], hiAccent: [2, 4, 6, 7], hiCopper: [1],
          det: 'On the octagon, pinning outlier T<sub>0</sub> = {(1, 7), (2, 4), (4, 6), (2, 6), (2, 7)} (where (1, 7) crosses ear (0, 2)) and keeping all members of Star<sub>8</sub>((0, 2)) that meet T<sub>0</sub> omits only 11 disjoint star members, reaching 1 + (42 &minus; 11) = 32 triangulations&mdash;tying the 2-of-3 ear-majority maximum HM(8) = 32 verified across 1,418 static HM nodes.' }
      ]
    },
    9: {
      hmText: '107..131 (Python)',
      thm: 'verify_kalai_meagher.py',
      verdict: '107 <= HM(9) <= 131 (Python witness W<sub>9</sub> = 107; HM(9) open)',
      picks: [
        { id: 'overview', label: 'Python witness W9 (1 + 106 = 107)', rightHead: 'Outlier T0 for W9 (Python)', rightBadge: '|W9| = 107 (HM(9) open)', tone: 'copper',
          main: [[0, 3], [0, 5], [0, 7], [3, 5], [5, 7]], copperMain: [[1, 3]], cross: [[0, 2]], sample: [],
          polys: [{ verts: [0, 3, 5, 7], cls: 'km-poly-copper' }], hiAccent: [0, 3, 5, 7], hiCopper: [1],
          det: 'Outside Lean (bundled pure-Python check in <code>verify/verify_kalai_meagher.py</code>), setting T<sub>0</sub> = {(0, 3), (0, 5), (0, 7), (1, 3), (3, 5), (5, 7)} gives W<sub>9</sub> = {T<sub>0</sub>} &cup; {T &isin; Star<sub>9</sub>((0, 2)) : T &cap; T<sub>0</sub> &ne; &empty;} of size 1 + 106 = 107 with empty common intersection across all 27 chords, establishing 107 &le; HM(9) &le; 131 while HM(9) remains open.' }
      ]
    }
  };

  const LP_DATA = {
    4: {
      wf: '1', gap: '0', valid: true, dual: 1, indepCount: 3, thm: 'KalaiMeagher/Companions.lean',
      verdict: 'w<sub>f</sub>(G<sub>4</sub>) = 1 = C<sub>1</sub> (zero LP gap at n = 4; companion lemma)',
      leftHead: 'Disjoint pair I (sum = 1)', leftBadge: '|I| = 2 disjoint',
      leftCfg: { n: 4, title: 'Square disjoint triangulations (0, 2) and (1, 3)', desc: 'Both diagonals of the square are disjoint triangulations summing to 1/2 + 1/2 = 1.', polys: [], cross: [[1, 3]], sample: [], main: [[0, 2]], hiAccent: [0, 2], hiCopper: [1, 3] },
      picks: [
        { id: 'orb0', label: 'Orbit 1 (size 2): w = 1/2', rightHead: 'Single D4 orbit (w = 1/2)', rightBadge: '2 * (1/2) = 1', main: [[0, 2]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }], hiAccent: [0, 2],
          det: 'At n = 4 (unselected Lean companion), the two triangulations {(0, 2)} and {(1, 3)} are chord-disjoint, so I = {{(0, 2)}, {(1, 3)}} forces w(T<sub>1</sub>) + w(T<sub>2</sub>) &le; 1 and &omega;<sub>f</sub>(G<sub>4</sub>) = 1 = C<sub>1</sub>. The fractional integrality gap opens at n = 5.' }
      ]
    },
    5: {
      wf: '5/2 = 2.5', gap: '+1/2', valid: false, dual: 5, indepCount: 10, thm: 'fractional_clique_five_to_eight',
      verdict: 'w<sub>f</sub>(G<sub>5</sub>) = 5/2 > 2 = C<sub>2</sub> (LP gap +1/2; 5-set dual cover)',
      leftHead: 'Disjoint pair I (max |I| = 2)', leftBadge: 'w sum = 1/2 + 1/2 = 1',
      leftCfg: { n: 5, title: 'Pentagon pair of chord-disjoint triangulations', desc: 'Disjoint pentagon triangulations {(0, 2), (0, 3)} and {(1, 3), (1, 4)} sharing zero chords.', polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }], cross: [[1, 3], [1, 4]], sample: [], main: [[0, 2], [0, 3]], hiAccent: [0, 2, 3], hiCopper: [1, 4] },
      picks: [
        { id: 'orb0', label: 'Single D5 fan orbit (size 5): w = 1/2', rightHead: 'Uniform weight w(T) = 1/2', rightBadge: '5 * (1/2) = 5/2', main: [[0, 2], [0, 3]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [0, 2, 3], cls: 'km-poly-accent' }], hiAccent: [0, 2, 3],
          det: 'At n = 5, the intersection graph G<sub>5</sub> is a 5-cycle C<sub>5</sub>: at most &lfloor;5/2&rfloor; = 2 triangulations can be pairwise chord-disjoint, so giving all 5 triangulations weight 1/2 satisfies &sum;<sub>T &isin; I</sub> w(T) &le; 1 on all 10 non-empty disjoint sets and achieves &omega;<sub>f</sub>(G<sub>5</sub>) = 5/2 &gt; 2 = C<sub>2</sub> (matching a 5-set dual cover, while &lfloor;5/2&rfloor; = 2 still recovers |&Fscr;| &le; 2 at n = 5).' }
      ]
    },
    6: {
      wf: '6', gap: '+1', valid: false, dual: 6, indepCount: 50, thm: 'fractional_clique_five_to_eight',
      verdict: 'w<sub>f</sub>(G<sub>6</sub>) = 6 > 5 = C<sub>3</sub> (LP gap +1; 6-set dual cover)',
      leftHead: 'Disjoint triple I (max |I| = 3)', leftBadge: '1/2 + 1/3 + 0 <= 1',
      leftCfg: { n: 6, title: 'Hexagon disjoint triangulation triple', desc: 'Pairwise chord-disjoint hexagon triangulations bounding orbit weights.', polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }], cross: [[1, 3], [1, 4], [1, 5]], sample: [[2, 5], [3, 5]], main: [[0, 2], [0, 3], [0, 4]], hiAccent: [0, 2, 3, 4], hiCopper: [1, 5] },
      picks: [
        { id: 'orb0', label: 'Fan orbit (6): w = 1/2', rightHead: 'Fan triangulation (6 in D6)', rightBadge: '6 * (1/2) = 3', main: [[0, 2], [0, 3], [0, 4]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }], hiAccent: [0, 2, 3, 4],
          det: 'At n = 6 (14 triangulations across 3 D<sub>6</sub>-orbits of sizes 6, 6, 2), assigning weights (1/2, 1/3, 1/2) yields 6&middot;(1/2) + 6&middot;(1/3) + 2&middot;(1/2) = 3 + 2 + 1 = 6 &gt; 5 = C<sub>3</sub>, certified in Lean against all 50 non-empty disjoint sets and a 6-element dual cover.' },
        { id: 'orb1', label: 'Zigzag orbit (6): w = 1/3', rightHead: 'Zigzag triangulation (6 in D6)', rightBadge: '6 * (1/3) = 2', main: [[0, 2], [2, 5], [3, 5]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [3, 4, 5], cls: 'km-poly-accent' }], hiAccent: [0, 2, 3, 5],
          det: 'Three zigzag triangulations can be pairwise chord-disjoint on the hexagon, capping the 6-element zigzag orbit at weight 1/3 (contributing 6 &middot; 1/3 = 2 to &omega;<sub>f</sub>(G<sub>6</sub>) = 6).' },
        { id: 'orb2', label: '3-ear triangle orbit (2): w = 1/2', rightHead: 'Alternating 3-ear (2 in D6)', rightBadge: '2 * (1/2) = 1', main: [[0, 2], [2, 4], [0, 4]], sample: [], polys: [{ verts: [0, 2, 4], cls: 'km-poly-accent' }], hiAccent: [0, 2, 4],
          det: 'The two alternating 3-ear triangulations {(0, 2), (2, 4), (0, 4)} and {(1, 3), (3, 5), (1, 5)} are disjoint from each other and carry weight 1/2 each, completing 3 + 2 + 1 = 6.' }
      ]
    },
    7: {
      wf: '63/4 = 15.75', gap: '+7/4', valid: false, dual: 31, indepCount: 392, thm: 'fractional_clique_five_to_eight',
      verdict: 'w<sub>f</sub>(G<sub>7</sub>) = 63/4 > 14 = C<sub>4</sub> (LP gap +7/4; 31-set dual cover)',
      leftHead: 'Ear-star baseline C4 = 14', leftBadge: '14 < 63/4 = 15.75',
      leftCfg: null,
      picks: [
        { id: 'orb0', label: 'Fan + central orbits (7 + 14): w = 1/2', rightHead: 'Weight-1/2 orbits (21 triangulations)', rightBadge: '21 * (1/2) = 42/4', main: [[0, 2], [0, 3], [0, 4], [0, 5]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }], hiAccent: [0, 2, 3, 4, 5],
          det: 'At n = 7 (42 triangulations across 4 D<sub>7</sub>-orbits of sizes 7, 14, 7, 14), primal weights (1/2, 1/4, 1/4, 1/2) sum to 7/2 + 14/4 + 7/4 + 14/2 = 63/4 = 15.75 &gt; 14 = C<sub>4</sub>, matched by an exported 31-element dual disjoint-triangulation cover over 392 non-empty disjoint sets.' },
        { id: 'orb1', label: 'Two-ear caterpillars (14 + 7): w = 1/4', rightHead: 'Weight-1/4 orbits (21 triangulations)', rightBadge: '21 * (1/4) = 21/4', main: [[0, 2], [2, 6], [3, 6], [3, 5]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }, { verts: [3, 4, 5], cls: 'km-poly-accent' }], hiAccent: [0, 2, 3, 5, 6],
          det: 'Combining the 21 weight-1/2 triangulations (42/4) and 21 weight-1/4 triangulations (21/4) gives &omega;<sub>f</sub>(G<sub>7</sub>) = 63/4 = 14 + 7/4, obstructing unweighted LP relaxations on G<sub>7</sub> (vertex degrees 27..30).' }
      ]
    },
    8: {
      wf: '133/3 = 44.33', gap: '+7/3', valid: false, dual: 63, indepCount: 5044, thm: 'fractional_clique_five_to_eight',
      verdict: 'w<sub>f</sub>(G<sub>8</sub>) = 133/3 > 42 = C<sub>5</sub> (LP gap +7/3; 63-set dual cover)',
      leftHead: 'Ear-star baseline C5 = 42', leftBadge: '42 < 133/3 = 44.33',
      leftCfg: null,
      picks: [
        { id: 'orb0', label: '4-ear inscribed square (4): w = 5/12', rightHead: '4-ear square orbit (w = 5/12)', rightBadge: '4 * (5/12) = 5/3', main: [[0, 2], [2, 4], [4, 6], [0, 6]], copperMain: [[0, 4]], sample: [], polys: [{ verts: [0, 2, 4, 6], cls: 'km-poly-copper' }], hiAccent: [0, 2, 4, 6],
          det: 'At n = 8 (132 triangulations across 12 D<sub>8</sub>-orbits, 5,044 non-empty disjoint sets), clearing denominators by 12 gives weights 1/2 (on 8 fans), 5/12 (on the 4 inscribed-square 4-ear triangulations shown), 1/3 (on 104 triangulations), and 1/4 (on 16 triangulations), totaling 4 + 5/3 + 104/3 + 4 = 133/3 &gt; 42 = C<sub>5</sub> with an exported 63-set dual cover.' },
        { id: 'orb1', label: 'Fan orbit (8): w = 1/2', rightHead: 'Octagon fan orbit (w = 1/2)', rightBadge: '8 * (1/2) = 4', main: [[0, 2], [0, 3], [0, 4], [0, 5], [0, 6]], sample: [], polys: [{ verts: [0, 1, 2], cls: 'km-poly-accent' }], hiAccent: [0, 2, 3, 4, 5, 6],
          det: 'Across 5 &le; n &le; 8, the rational gap &omega;<sub>f</sub>(G<sub>n</sub>) &minus; C<sub>n&minus;3</sub> grows through 1/2, 1, 7/4, and 7/3; while &lfloor;5/2&rfloor; = 2 still implies C<sub>2</sub> at n = 5, the rounded LP bound &lfloor;&omega;<sub>f</sub>(G<sub>n</sub>)&rfloor; = 6, 15, 44 strictly exceeds C<sub>n&minus;3</sub> = 5, 14, 42 for 6 &le; n &le; 8.' }
      ]
    }
  };

  function starPicksFor(m) {
    const list = [];
    const maxB = Math.min(m - 2, 6);
    for (let b = 2; b <= maxB; b++) {
      const d1 = b - 1, d2 = m - 2 - d1;
      const sz = CAT[d1] * CAT[d2];
      const tag = (d1 === 1 || d2 === 1) ? 'ear' : ('d=' + Math.min(d1, d2));
      list.push({ id: '0,' + b, a: 0, b: b, label: '(0, ' + b + ') ' + tag + ' [' + fmt(sz) + ']' });
    }
    if (m >= 5) {
      list.push({ id: '1,3', a: 1, b: 3, label: '(1, 3) ear [' + fmt(CAT[m - 3]) + ']' });
    }
    if (m >= 6) {
      const sz14 = CAT[2] * CAT[m - 4];
      list.push({ id: '1,4', a: 1, b: 4, label: '(1, 4) d=2 [' + fmt(sz14) + ']' });
    }
    return list;
  }

  function validOrders(md) {
    if (md === 'hm') return [6, 7, 8, 9];
    if (md === 'lp') return [4, 5, 6, 7, 8];
    return [4, 5, 6, 7, 8, 9, 10];
  }

  function syncTableHighlight() {
    for (const tr of root.querySelectorAll('#kmSeqBody tr[data-km-row]')) {
      if (Number(tr.dataset.kmRow) === n) tr.setAttribute('data-current', 'true');
      else tr.removeAttribute('data-current');
    }
  }

  function renderOrders() {
    const ns = validOrders(mode);
    if (!ns.includes(n)) n = ns.includes(8) ? 8 : ns[ns.length - 1];
    ordersEl.innerHTML = ns.map(v =>
      '<button type="button" data-km-n="' + v + '" aria-pressed="' + (v === n ? 'true' : 'false') + '">n = ' + v + '</button>'
    ).join('');
  }

  function render() {
    for (const btn of root.querySelectorAll('[data-km-mode]')) {
      btn.setAttribute('aria-pressed', btn.dataset.kmMode === mode ? 'true' : 'false');
    }
    renderOrders();
    syncTableHighlight();

    const chordsCount = (n * (n - 3)) / 2;

    if (mode === 'star') {
      const spicks = starPicksFor(n);
      let cur = spicks.find(p => p.id === pick);
      if (!cur) {
        cur = spicks.find(p => p.b === Math.min(4, n - 2) && p.a === 0) || spicks[0];
        pick = cur.id;
      }
      picksEl.innerHTML = spicks.map(p =>
        '<button type="button" class="nnm-pill km-pill" data-km-pick="' + p.id + '" aria-pressed="' + (p.id === pick ? 'true' : 'false') + '">' + p.label + '</button>'
      ).join('');

      const a = cur.a, b = cur.b;
      const d1 = b - a - 1, d2 = n - 2 - d1;
      const starSz = CAT[d1] * CAT[d2];
      const earBound = CAT[n - 3];
      const isEar = (d1 === 1 || d2 === 1);
      const crossed = allChords(n).filter(c => crosses([a, b], c));
      const [arc1, arc2] = splitSubpolygons(n, a, b);
      const samp = fanTriangulation(arc1).concat(fanTriangulation(arc2));

      stateOut.innerHTML = GNAMES[n] + ' (n = ' + n + ') / Chord (' + a + ', ' + b + ') splits into ' + (d1 + 2) + '-gon + ' + (d2 + 2) + '-gon';
      verdictOut.dataset.valid = isEar ? 'true' : 'false';
      verdictOut.innerHTML = isEar
        ? 'Ear-star C<sub>' + d1 + '</sub> * C<sub>' + d2 + '</sub> = ' + fmt(starSz) + ' = C<sub>' + (n - 3) + '</sub> (attains bound)'
        : 'Interior star C<sub>' + d1 + '</sub> * C<sub>' + d2 + '</sub> = ' + fmt(starSz) + ' < ' + fmt(earBound) + ' = C<sub>' + (n - 3) + '</sub>';

      leftTitle.innerHTML = 'Ear-star Star((0, 2))';
      leftBadge.removeAttribute('data-tone');
      leftBadge.innerHTML = fmt(earBound) + ' = C<sub>' + (n - 3) + '</sub>';
      renderPolygonSvg(leftSvg, 'kmLeftSvgTitle', 'kmLeftSvgDesc', earStarPanel(n));

      rightTitle.innerHTML = 'Selected chord (' + a + ', ' + b + ')';
      rightBadge.dataset.tone = isEar ? 'accent' : 'copper';
      rightBadge.innerHTML = fmt(CAT[d1]) + ' * ' + fmt(CAT[d2]) + ' = ' + fmt(starSz);
      renderPolygonSvg(rightSvg, 'kmRightSvgTitle', 'kmRightSvgDesc', {
        n: n,
        title: GNAMES[n] + ' fixed-chord star on (' + a + ', ' + b + ') of size ' + fmt(starSz),
        desc: 'Chord (' + a + ', ' + b + ') cuts the ' + n + '-gon into a ' + (d1 + 2) + '-gon and a ' + (d2 + 2) + '-gon, crossing ' + crossed.length + ' excluded chords.',
        polys: [{ verts: arc1.length <= arc2.length ? arc1 : arc2, cls: isEar ? 'km-poly-accent' : 'km-poly-copper' }],
        cross: crossed,
        sample: samp,
        main: isEar ? [[a, b]] : [],
        copperMain: isEar ? [] : [[a, b]],
        hiAccent: isEar ? [a, b] : [],
        hiCopper: isEar ? [] : [a, b]
      });

      k1L.innerHTML = 'Ambient |T<sub>' + n + '</sub>|';
      k1V.innerHTML = fmt(CAT[n - 2]) + ' (' + chordsCount + ' chords, ' + ORBITS[n] + ' orbits)';
      k2L.innerHTML = 'Selected star';
      k2V.innerHTML = fmt(starSz) + ' (' + crossed.length + ' crossed out)';
      k3L.innerHTML = 'Static EKR tree';
      k3V.innerHTML = fmt(EKR_NODES[n]) + (EKR_NODES[n] === 1 ? ' node' : ' nodes') + ' (D<sub>' + n + '</sub> peeled)';
      k4L.innerHTML = 'Lean theorem';
      k4V.innerHTML = '<code>kalai_triangulations_eq_catalan_iff</code>';
      detL.innerHTML = 'Subpolygon split &amp; ear-star equality check';
      const earCount = n === 4 ? 2 : n;
      detV.innerHTML = 'Chord (' + a + ', ' + b + ') cuts off ' + Math.min(d1, d2) + (Math.min(d1, d2) === 1 ? ' triangle' : ' triangles') +
        ', partitioning the ' + n + '-gon into a ' + (d1 + 2) + '-gon (C<sub>' + d1 + '</sub> = ' + fmt(CAT[d1]) + ') and a ' + (d2 + 2) + '-gon (C<sub>' + d2 + '</sub> = ' + fmt(CAT[d2]) +
        ') while crossing ' + d1 + ' &middot; ' + d2 + ' = ' + crossed.length + ' chords. ' +
        (isEar
          ? 'Because (' + a + ', ' + b + ') is one of the ' + earCount + ' ear chords of the ' + n + '-gon, its star reaches the full Catalan bound C<sub>' + (n - 3) + '</sub> = ' + fmt(earBound) + '.'
          : 'By Catalan log-convexity (Frost, 2017), C<sub>' + d1 + '</sub> &middot; C<sub>' + d2 + '</sub> = ' + fmt(starSz) + ' falls strictly below the ear-star size C<sub>' + (n - 3) + '</sub> = ' + fmt(earBound) + '; Lean proves |&Fscr;| = ' + fmt(earBound) + ' holds if and only if &Fscr; is a full ear-star.');
      return;
    }

    if (mode === 'hm') {
      const info = HM_DATA[n];
      let cur = info.picks.find(p => p.id === pick);
      if (!cur) {
        cur = info.picks[0];
        pick = cur.id;
      }
      picksEl.innerHTML = info.picks.map(p =>
        '<button type="button" class="nnm-pill km-pill" data-km-pick="' + p.id + '" aria-pressed="' + (p.id === pick ? 'true' : 'false') + '">' + p.label + '</button>'
      ).join('');

      stateOut.innerHTML = GNAMES[n] + ' (n = ' + n + ') / Hilton-Milner maxima : Ear-star (' + fmt(CAT[n - 3]) + ') vs ' + cur.rightHead;
      verdictOut.dataset.valid = cur.tone === 'accent' ? 'true' : 'false';
      verdictOut.innerHTML = info.verdict;

      leftTitle.innerHTML = 'Ear-star Star((0, 2))';
      leftBadge.removeAttribute('data-tone');
      leftBadge.innerHTML = fmt(CAT[n - 3]) + ' = C<sub>' + (n - 3) + '</sub>';
      renderPolygonSvg(leftSvg, 'kmLeftSvgTitle', 'kmLeftSvgDesc', earStarPanel(n));

      rightTitle.innerHTML = cur.rightHead;
      rightBadge.dataset.tone = cur.tone;
      rightBadge.innerHTML = cur.rightBadge;
      renderPolygonSvg(rightSvg, 'kmRightSvgTitle', 'kmRightSvgDesc', {
        n: n,
        title: GNAMES[n] + ' ' + cur.rightHead,
        desc: 'Non-star intersecting triangulation witness configuration on the ' + n + '-gon.',
        polys: cur.polys,
        cross: cur.cross,
        sample: cur.sample,
        main: cur.main,
        copperMain: cur.copperMain,
        hiAccent: cur.hiAccent,
        hiCopper: cur.hiCopper
      });

      k1L.innerHTML = 'Ambient |T<sub>' + n + '</sub>|';
      k1V.innerHTML = fmt(CAT[n - 2]) + ' = C<sub>' + (n - 2) + '</sub> (' + chordsCount + ' chords)';
      k2L.innerHTML = 'Ear-star bound';
      k2V.innerHTML = fmt(CAT[n - 3]) + ' = C<sub>' + (n - 3) + '</sub>';
      k3L.innerHTML = 'Non-star HM(' + n + ')';
      k3V.innerHTML = n === 8 ? '32 (3*14 - 2*5)' : info.hmText;
      k4L.innerHTML = n === 9 ? 'Verified in' : 'Lean theorem';
      k4V.innerHTML = '<code>' + info.thm + '</code>';
      detL.innerHTML = 'Geometry &amp; intersection check';
      detV.innerHTML = cur.det;
      return;
    }

    // mode === 'lp'
    const lp = LP_DATA[n];
    let cur = lp.picks.find(p => p.id === pick);
    if (!cur) {
      cur = lp.picks[0];
      pick = cur.id;
    }
    picksEl.innerHTML = lp.picks.map(p =>
      '<button type="button" class="nnm-pill km-pill" data-km-pick="' + p.id + '" aria-pressed="' + (p.id === pick ? 'true' : 'false') + '">' + p.label + '</button>'
    ).join('');

    stateOut.innerHTML = GNAMES[n] + ' (n = ' + n + ') / Fractional clique : C<sub>' + (n - 3) + '</sub> = ' + CAT[n - 3] + ' vs w<sub>f</sub>(G<sub>' + n + '</sub>) = ' + lp.wf;
    verdictOut.dataset.valid = lp.valid ? 'true' : 'false';
    verdictOut.innerHTML = lp.verdict;

    leftTitle.innerHTML = lp.leftHead;
    leftBadge.removeAttribute('data-tone');
    leftBadge.innerHTML = lp.leftBadge;
    renderPolygonSvg(leftSvg, 'kmLeftSvgTitle', 'kmLeftSvgDesc', lp.leftCfg || earStarPanel(n));

    rightTitle.innerHTML = cur.rightHead;
    rightBadge.dataset.tone = lp.valid ? 'accent' : 'copper';
    rightBadge.innerHTML = cur.rightBadge;
    renderPolygonSvg(rightSvg, 'kmRightSvgTitle', 'kmRightSvgDesc', {
      n: n,
      title: GNAMES[n] + ' ' + cur.rightHead,
      desc: 'Representative triangulation in dihedral orbit for fractional clique primal weights on the ' + n + '-gon intersection graph.',
      polys: cur.polys,
      cross: [],
      sample: cur.sample,
      main: lp.valid ? cur.main : [],
      copperMain: lp.valid ? [] : (cur.copperMain || []).concat(cur.main),
      hiAccent: lp.valid ? cur.hiAccent : [],
      hiCopper: lp.valid ? [] : cur.hiAccent
    });

    k1L.innerHTML = 'Integral C<sub>' + (n - 3) + '</sub>';
    k1V.innerHTML = String(CAT[n - 3]) + ' (ear-star)';
    k2L.innerHTML = 'LP value w<sub>f</sub>(G<sub>' + n + '</sub>)';
    k2V.innerHTML = lp.wf + ' (gap ' + lp.gap + ')';
    k3L.innerHTML = 'Dual cover / sets';
    k3V.innerHTML = lp.dual + ' of ' + fmt(lp.indepCount) + ' disjoint sets';
    k4L.innerHTML = 'Lean theorem';
    k4V.innerHTML = '<code>' + lp.thm + '</code>';
    detL.innerHTML = 'Primal-dual LP certificate check';
    detV.innerHTML = cur.det;
  }

  root.addEventListener('click', (ev) => {
    const mBtn = ev.target.closest('[data-km-mode]');
    if (mBtn) {
      mode = mBtn.dataset.kmMode;
      pick = 'overview';
      render();
      return;
    }
    const nBtn = ev.target.closest('[data-km-n]');
    if (nBtn) {
      n = Number(nBtn.dataset.kmN);
      pick = 'overview';
      render();
      return;
    }
    const pBtn = ev.target.closest('[data-km-pick]');
    if (pBtn) {
      pick = pBtn.dataset.kmPick;
      render();
    }
  });

  root.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    const btn = ev.target.closest('button');
    if (!btn) return;
    const group = btn.parentElement;
    if (!group) return;
    const btns = [...group.querySelectorAll('button:not([disabled])')];
    const idx = btns.indexOf(btn);
    if (idx < 0) return;
    ev.preventDefault();
    const next = btns[(idx + (ev.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
    next.focus();
    next.click();
  });
})();
