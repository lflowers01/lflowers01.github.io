'use strict';

// Original point meshes, all bounded by the same unit sphere as the torus, built lazily on first use.
function studyTubeFlat(out, center, radius, outer, steps = 160) {
  const outerFlag = outer ? 1 : 0;
  for (let i = 0; i < steps; i++) {
    const t = i / steps, p = center(t), q = center(t + .0001);
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
    const length = Math.hypot(dx, dy, dz) || 1;
    const tx = dx / length, ty = dy / length, tz = dz / length;
    const ax = Math.abs(ty) < .9 ? 0 : 1, ay = Math.abs(ty) < .9 ? 1 : 0, az = 0;
    let nx = ty * az - tz * ay, ny = tz * ax - tx * az, nz = tx * ay - ty * ax;
    const norm = Math.hypot(nx, ny, nz) || 1;
    nx /= norm; ny /= norm; nz /= norm;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const ca = Math.cos(a), sa = Math.sin(a);
      const rnx = nx * ca + bx * sa, rny = ny * ca + by * sa, rnz = nz * ca + bz * sa;
      out.push(p[0] + rnx * radius, p[1] + rny * radius, p[2] + rnz * radius, rnx, rny, rnz, outerFlag);
    }
  }
}

const formBuilders = {
  1: () => {
    const out = [], inv3 = 1 / Math.sqrt(3);
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      for (let a = 0; a <= 36; a++) for (let b = 0; b <= 36 - a; b++) {
        out.push(.66 * x * a / 36, .66 * y * b / 36, .66 * z * (1 - (a + b) / 36), x * inv3, y * inv3, z * inv3, 0);
      }
    }
    for (let axis = 0; axis < 3; axis++) for (const a of [-.52, .52]) for (const b of [-.52, .52]) {
      studyTubeFlat(out, t => {
        const v = -.52 + t * 1.04;
        return axis === 0 ? [v, a, b] : axis === 1 ? [a, v, b] : [a, b, v];
      }, .015, true, 90);
    }
    return new Float32Array(out);
  },
  2: () => {
    const out = [];
    for (let u = 0; u < Math.PI * 2; u += .065) {
      const cu = Math.cos(u), su = Math.sin(u);
      for (let v = .035; v < Math.PI; v += .055) {
        const sv = Math.sin(v), ny = Math.cos(v), nx = sv * cu, nz = sv * su;
        out.push(nx * .51, ny * .51, nz * .51, nx, ny, nz, 0);
      }
    }
    for (let axis = 0; axis < 3; axis++) studyTubeFlat(out, t => {
      const c = .89 * Math.cos(t * Math.PI * 2), s = .89 * Math.sin(t * Math.PI * 2);
      return axis === 0 ? [0, c, s] : axis === 1 ? [c, 0, s] : [c, s, 0];
    }, .025, true);
    return new Float32Array(out);
  },
  3: () => {
    const out = [];
    for (const phase of [0, Math.PI]) studyTubeFlat(out, t => [
      .37 * Math.cos(t * Math.PI * 4 + phase), (t - .5) * 1.24, .37 * Math.sin(t * Math.PI * 4 + phase),
    ], .055, false, 230);
    for (let rung = 0; rung <= 16; rung++) {
      const t = rung / 16, angle = t * Math.PI * 4, ca = Math.cos(angle), sa = Math.sin(angle);
      studyTubeFlat(out, s => [(.74 * s - .37) * ca, (t - .5) * 1.24, (.74 * s - .37) * sa], .018, false, 44);
    }
    for (const y of [-.67, .67]) for (let edge = 0; edge < 8; edge++) {
      const a = edge * Math.PI / 4, b = (edge + 1) * Math.PI / 4;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      studyTubeFlat(out, t => [.58 * ((1 - t) * ca + t * cb), y, .58 * ((1 - t) * sa + t * sb)], .013, true, 40);
    }
    for (let edge = 0; edge < 4; edge++) {
      const angle = edge * Math.PI / 2, ca = Math.cos(angle), sa = Math.sin(angle);
      studyTubeFlat(out, t => [.58 * ca, (t - .5) * 1.34, .58 * sa], .013, true, 90);
    }
    return new Float32Array(out);
  },
  4: () => {
    const out = [], W = .82, H = .56;
    const line = (x1, y1, x2, y2, r, z = 0, steps = 70) => studyTubeFlat(out, t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z], r, false, steps);
    const fill = (x1, y1, x2, y2, gap = .028) => { for (let x = x1; x <= x2; x += gap) for (let y = y1; y <= y2; y += gap) out.push(x, y, -.02, 0, 0, 1, 0); };
    line(-W, -H, W, -H, .03); line(W, -H, W, H, .03, 0, 50); line(W, H, -W, H, .03); line(-W, H, -W, -H, .03, 0, 50);
    fill(-W, -H, W, -.38); line(-W, -.36, W, -.36, .014);
    for (const x of [-.7, -.59, -.48]) for (let u = 0; u < Math.PI * 2; u += .5) for (let v = .3; v < Math.PI; v += .5) {
      const nx = Math.sin(v) * Math.cos(u), ny = Math.cos(v), nz = Math.sin(v) * Math.sin(u);
      out.push(x + nx * .045, -.46 + ny * .045, .03 + nz * .045, nx, ny, nz, 0);
    }
    line(-.66, -.2, .08, -.2, .035);
    for (const [y, end] of [[-.06, .04], [.04, -.04], [.14, .1]]) line(-.66, y, end, y, .014);
    fill(.2, -.24, .66, .18); line(.2, -.24, .66, -.24, .014, 0, 30); line(.66, -.24, .66, .18, .014, 0, 30); line(.66, .18, .2, .18, .014, 0, 30); line(.2, .18, .2, -.24, .014, 0, 30);
    line(-.66, .36, -.3, .36, .045, 0, 40);
    const arrow = [[0, 0], [0, .32], [.08, .25], [.14, .37], [.19, .35], [.13, .23], [.23, .23], [0, 0]].map(([x, y]) => [.28 + x, .14 + y]);
    for (let i = 0; i < arrow.length - 1; i++) line(...arrow[i], ...arrow[i + 1], .02, .24, 30);
    return new Float32Array(out);
  },
  5: () => {
    const out = [];
    const surface = (P, cx, cy, cz, du = .05, dv = .05) => {
      for (let u = 0; u < Math.PI * 2; u += du) for (let v = dv / 2; v < Math.PI; v += dv) {
        const p = P(u, v), pu = P(u + 1e-3, v), pv = P(u, v + 1e-3);
        const ax = pu[0] - p[0], ay = pu[1] - p[1], az = pu[2] - p[2];
        const bx = pv[0] - p[0], by = pv[1] - p[1], bz = pv[2] - p[2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        if (nx * (p[0] - cx) + ny * (p[1] - cy) + nz * (p[2] - cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
        out.push(p[0], p[1], p[2], nx, ny, nz, 0);
      }
    };
    for (const side of [-1, 1]) {
      const cz = side * .17;
      surface((u, v) => {
        const sv = Math.sin(v), d0 = sv * Math.cos(u), d1 = Math.cos(v), d2 = sv * Math.sin(u);
        const fold = 1 + .07 * Math.sin(11 * u + 3 * Math.sin(6 * v + side)) * Math.sin(9 * v + 2 * Math.cos(4 * u));
        const underside = d1 - .22 * Math.max(0, d1 - .15);
        return [.8 * d0 * fold, -.06 + .52 * underside * fold, cz + .33 * d2 * fold];
      }, 0, -.06, cz);
    }
    for (const side of [-1, 1]) {
      const cz = side * .11;
      surface((u, v) => {
        const sv = Math.sin(v), d0 = sv * Math.cos(u), d1 = Math.cos(v), d2 = sv * Math.sin(u);
        const ridge = 1 + .035 * Math.sin(24 * v + 2 * d2 + side * .5) * sv;
        return [.44 + .32 * d0 * ridge, .29 + .19 * d1 * ridge, cz + .27 * d2 * ridge];
      }, .44, .29, cz, .09, .065);
    }
    studyTubeFlat(out, t => [.34 - .13 * t, .3 + .49 * t, 0], .08, false, 60);
    return new Float32Array(out);
  },
};

function makeStudyForm(idx, name, sway = false) {
  let flat = null, tuples = null;
  return {
    name,
    sway,
    get flatPoints() { return idx === 0 ? null : (flat ||= formBuilders[idx]()); },
    get points() {
      if (idx === 0) return null;
      if (!tuples) {
        const f = this.flatPoints;
        tuples = [];
        for (let i = 0; i < f.length; i += 7) tuples.push([f[i], f[i + 1], f[i + 2], f[i + 3], f[i + 4], f[i + 5], f[i + 6] > .5]);
      }
      return tuples;
    },
  };
}

const studyForms = [
  makeStudyForm(0, 'nested torus'),
  makeStudyForm(1, 'octahedron in a cube cage'),
  makeStudyForm(2, 'gyroscope'),
  makeStudyForm(3, 'double helix'),
  makeStudyForm(4, 'browser window', true),
  makeStudyForm(5, 'brain', true),
];
