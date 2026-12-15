'use strict';

// Original point meshes, all bounded by the same unit sphere as the torus, built lazily on first use.
const TUBE_COS = new Float32Array(8), TUBE_SIN = new Float32Array(8);
for (let k = 0; k < 8; k++) {
  TUBE_COS[k] = Math.cos(k * Math.PI / 4);
  TUBE_SIN[k] = Math.sin(k * Math.PI / 4);
}
const _p = new Float64Array(3), _q = new Float64Array(3);

function studyTubeFlat(out, center, radius, outer, steps = 160) {
  const outerFlag = outer ? 1 : 0;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    center(t, _p); center(t + .0001, _q);
    const dx = _q[0] - _p[0], dy = _q[1] - _p[1], dz = _q[2] - _p[2];
    const invLen = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
    const tx = dx * invLen, ty = dy * invLen, tz = dz * invLen;
    const ax = Math.abs(ty) < .9 ? 0 : 1, ay = 1 - ax;
    let nx = -tz * ay, ny = tz * ax, nz = tx * ay - ty * ax;
    const invNorm = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    nx *= invNorm; ny *= invNorm; nz *= invNorm;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const px = _p[0], py = _p[1], pz = _p[2];
    for (let k = 0; k < 8; k++) {
      const ca = TUBE_COS[k], sa = TUBE_SIN[k];
      const rnx = nx * ca + bx * sa, rny = ny * ca + by * sa, rnz = nz * ca + bz * sa;
      out.push(px + rnx * radius, py + rny * radius, pz + rnz * radius, rnx, rny, rnz, outerFlag);
    }
  }
}

function studyLineFlat(out, x1, y1, z1, x2, y2, z2, radius, outer, steps = 70) {
  const outerFlag = outer ? 1 : 0;
  const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  const invLen = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
  const tx = dx * invLen, ty = dy * invLen, tz = dz * invLen;
  const ax = Math.abs(ty) < .9 ? 0 : 1, ay = 1 - ax;
  let nx = -tz * ay, ny = tz * ax, nz = tx * ay - ty * ax;
  const invNorm = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
  nx *= invNorm; ny *= invNorm; nz *= invNorm;
  const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
  const stepInv = 1 / steps;
  for (let i = 0; i < steps; i++) {
    const t = i * stepInv;
    const px = x1 + dx * t, py = y1 + dy * t, pz = z1 + dz * t;
    for (let k = 0; k < 8; k++) {
      const ca = TUBE_COS[k], sa = TUBE_SIN[k];
      const rnx = nx * ca + bx * sa, rny = ny * ca + by * sa, rnz = nz * ca + bz * sa;
      out.push(px + rnx * radius, py + rny * radius, pz + rnz * radius, rnx, rny, rnz, outerFlag);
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
      if (axis === 0) studyLineFlat(out, -.52, a, b, .52, a, b, .015, true, 90);
      else if (axis === 1) studyLineFlat(out, a, -.52, b, a, .52, b, .015, true, 90);
      else studyLineFlat(out, a, b, -.52, a, b, .52, .015, true, 90);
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
    for (let axis = 0; axis < 3; axis++) studyTubeFlat(out, (t, dst) => {
      const c = .89 * Math.cos(t * Math.PI * 2), s = .89 * Math.sin(t * Math.PI * 2);
      if (axis === 0) { dst[0] = 0; dst[1] = c; dst[2] = s; }
      else if (axis === 1) { dst[0] = c; dst[1] = 0; dst[2] = s; }
      else { dst[0] = c; dst[1] = s; dst[2] = 0; }
    }, .025, true);
    return new Float32Array(out);
  },
  3: () => {
    const out = [];
    for (const phase of [0, Math.PI]) studyTubeFlat(out, (t, dst) => {
      dst[0] = .37 * Math.cos(t * Math.PI * 4 + phase);
      dst[1] = (t - .5) * 1.24;
      dst[2] = .37 * Math.sin(t * Math.PI * 4 + phase);
    }, .055, false, 230);
    for (let rung = 0; rung <= 16; rung++) {
      const t = rung / 16, angle = t * Math.PI * 4, ca = Math.cos(angle), sa = Math.sin(angle), ry = (t - .5) * 1.24;
      studyLineFlat(out, -.37 * ca, ry, -.37 * sa, .37 * ca, ry, .37 * sa, .018, false, 44);
    }
    for (const y of [-.67, .67]) for (let edge = 0; edge < 8; edge++) {
      const a = edge * Math.PI / 4, b = (edge + 1) * Math.PI / 4;
      studyLineFlat(out, .58 * Math.cos(a), y, .58 * Math.sin(a), .58 * Math.cos(b), y, .58 * Math.sin(b), .013, true, 40);
    }
    for (let edge = 0; edge < 4; edge++) {
      const angle = edge * Math.PI / 2, x = .58 * Math.cos(angle), z = .58 * Math.sin(angle);
      studyLineFlat(out, x, -.67, z, x, .67, z, .013, true, 90);
    }
    return new Float32Array(out);
  },
  4: () => {
    const out = [], W = .82, H = .56;
    const line = (x1, y1, x2, y2, r, z = 0, steps = 70) => studyLineFlat(out, x1, y1, z, x2, y2, z, r, false, steps);
    const fill = (x1, y1, x2, y2, gap = .028) => {
      for (let x = x1; x <= x2; x += gap) for (let y = y1; y <= y2; y += gap) out.push(x, y, -.02, 0, 0, 1, 0);
    };
    line(-W, -H, W, -H, .03); line(W, -H, W, H, .03, 0, 50); line(W, H, -W, H, .03); line(-W, H, -W, -H, .03, 0, 50);
    fill(-W, -H, W, -.38); line(-W, -.36, W, -.36, .014);
    for (let u = 0; u < Math.PI * 2; u += .5) {
      const cu = Math.cos(u), su = Math.sin(u);
      for (let v = .3; v < Math.PI; v += .5) {
        const sv = Math.sin(v), nx = sv * cu, ny = Math.cos(v), nz = sv * su;
        const rx = nx * .045, ry = -.46 + ny * .045, rz = .03 + nz * .045;
        out.push(-.7 + rx, ry, rz, nx, ny, nz, 0, -.59 + rx, ry, rz, nx, ny, nz, 0, -.48 + rx, ry, rz, nx, ny, nz, 0);
      }
    }
    line(-.66, -.2, .08, -.2, .035);
    line(-.66, -.06, .04, -.06, .014);
    line(-.66, .04, -.04, .04, .014);
    line(-.66, .14, .1, .14, .014);
    fill(.2, -.24, .66, .18);
    line(.2, -.24, .66, -.24, .014, 0, 30); line(.66, -.24, .66, .18, .014, 0, 30);
    line(.66, .18, .2, .18, .014, 0, 30); line(.2, .18, .2, -.24, .014, 0, 30);
    line(-.66, .36, -.3, .36, .045, 0, 40);
    const ax = [.28, .28, .36, .42, .47, .41, .51, .28];
    const ay = [.14, .46, .39, .51, .49, .37, .37, .14];
    for (let i = 0; i < 7; i++) line(ax[i], ay[i], ax[i + 1], ay[i + 1], .02, .24, 30);
    return new Float32Array(out);
  },
  5: () => {
    const duH = .065, dvH = .065;
    const uCountH = Math.ceil(Math.PI * 2 / duH), vCountH = Math.ceil((Math.PI - dvH / 2) / dvH);
    const duC = .09, dvC = .065;
    const uCountC = Math.ceil(Math.PI * 2 / duC), vCountC = Math.ceil((Math.PI - dvC / 2) / dvC);
    const stemSteps = 60;
    const totalVerts = 2 * uCountH * vCountH + 2 * uCountC * vCountC + stemSteps * 8;
    const out = new Float32Array(totalVerts * 7);
    let offset = 0;

    // Precompute outer u trig tables for cerebral hemispheres once for both sides
    const cuH = new Float64Array(uCountH), suH = new Float64Array(uCountH);
    const cuHd = new Float64Array(uCountH), suHd = new Float64Array(uCountH);
    const s11u = new Float64Array(uCountH), c11u = new Float64Array(uCountH);
    const s11ud = new Float64Array(uCountH), c11ud = new Float64Array(uCountH);
    const sD = new Float64Array(uCountH), cD = new Float64Array(uCountH);
    const sDd = new Float64Array(uCountH), cDd = new Float64Array(uCountH);
    for (let i = 0; i < uCountH; i++) {
      const u = i * duH, ud = u + 1e-3;
      cuH[i] = Math.cos(u); suH[i] = Math.sin(u);
      cuHd[i] = Math.cos(ud); suHd[i] = Math.sin(ud);
      s11u[i] = Math.sin(11 * u); c11u[i] = Math.cos(11 * u);
      s11ud[i] = Math.sin(11 * ud); c11ud[i] = Math.cos(11 * ud);
      const d = 2 * Math.cos(4 * u), dd = 2 * Math.cos(4 * ud);
      sD[i] = Math.sin(d); cD[i] = Math.cos(d);
      sDd[i] = Math.sin(dd); cDd[i] = Math.cos(dd);
    }

    const svH = new Float64Array(vCountH), unH = new Float64Array(vCountH);
    const svHd = new Float64Array(vCountH), unHd = new Float64Array(vCountH);
    const s9v = new Float64Array(vCountH), c9v = new Float64Array(vCountH);
    const s9vd = new Float64Array(vCountH), c9vd = new Float64Array(vCountH);
    for (let j = 0; j < vCountH; j++) {
      const v = dvH / 2 + j * dvH, vd = v + 1e-3;
      const d1 = Math.cos(v), d1d = Math.cos(vd);
      svH[j] = Math.sin(v); unH[j] = .52 * (d1 - .22 * Math.max(0, d1 - .15));
      svHd[j] = Math.sin(vd); unHd[j] = .52 * (d1d - .22 * Math.max(0, d1d - .15));
      s9v[j] = Math.sin(9 * v); c9v[j] = Math.cos(9 * v);
      s9vd[j] = Math.sin(9 * vd); c9vd[j] = Math.cos(9 * vd);
    }

    const sB = new Float64Array(vCountH), cB = new Float64Array(vCountH);
    const sBd = new Float64Array(vCountH), cBd = new Float64Array(vCountH);
    for (const side of [-1, 1]) {
      const cz = side * .17;
      for (let j = 0; j < vCountH; j++) {
        const v = dvH / 2 + j * dvH, vd = v + 1e-3;
        const b = 3 * Math.sin(6 * v + side), bd = 3 * Math.sin(6 * vd + side);
        sB[j] = Math.sin(b); cB[j] = Math.cos(b);
        sBd[j] = Math.sin(bd); cBd[j] = Math.cos(bd);
      }
      for (let i = 0; i < uCountH; i++) {
        const cu = cuH[i], su = suH[i], cud = cuHd[i], sud = suHd[i];
        const su11 = s11u[i], cu11 = c11u[i], su11d = s11ud[i], cu11d = c11ud[i];
        const sd = sD[i], cd = cD[i], sdd = sDd[i], cdd = cDd[i];
        for (let j = 0; j < vCountH; j++) {
          const sv = svH[j], un = unH[j], svd = svHd[j], und = unHd[j];
          const w2 = s9v[j] * cd + c9v[j] * sd;
          const fold = 1 + .07 * (su11 * cB[j] + cu11 * sB[j]) * w2;
          const px = .8 * sv * cu * fold, py = -.06 + un * fold, pz = cz + .33 * sv * su * fold;

          const foldU = 1 + .07 * (su11d * cB[j] + cu11d * sB[j]) * (s9v[j] * cdd + c9v[j] * sdd);
          const ax = .8 * sv * cud * foldU - px, ay = -.06 + un * foldU - py, az = cz + .33 * sv * sud * foldU - pz;

          const foldV = 1 + .07 * (su11 * cBd[j] + cu11 * sBd[j]) * (s9vd[j] * cd + c9vd[j] * sd);
          const bx = .8 * svd * cu * foldV - px, by = -.06 + und * foldV - py, bz = cz + .33 * svd * su * foldV - pz;

          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
          let invLen = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
          if (nx * px + ny * (py + .06) + nz * (pz - cz) < 0) invLen = -invLen;
          out[offset++] = px; out[offset++] = py; out[offset++] = pz;
          out[offset++] = nx * invLen; out[offset++] = ny * invLen; out[offset++] = nz * invLen;
          out[offset++] = 0;
        }
      }
    }

    // Cerebellum lobes
    const cuC = new Float64Array(uCountC), suC = new Float64Array(uCountC);
    const cuCd = new Float64Array(uCountC), suCd = new Float64Array(uCountC);
    for (let i = 0; i < uCountC; i++) {
      const u = i * duC, ud = u + 1e-3;
      cuC[i] = Math.cos(u); suC[i] = Math.sin(u);
      cuCd[i] = Math.cos(ud); suCd[i] = Math.sin(ud);
    }
    const svC = new Float64Array(vCountC), cvC = new Float64Array(vCountC);
    const svCd = new Float64Array(vCountC), cvCd = new Float64Array(vCountC);
    for (let j = 0; j < vCountC; j++) {
      const v = dvC / 2 + j * dvC, vd = v + 1e-3;
      svC[j] = Math.sin(v); cvC[j] = Math.cos(v);
      svCd[j] = Math.sin(vd); cvCd[j] = Math.cos(vd);
    }
    for (const side of [-1, 1]) {
      const cz = side * .11, phase = side * .5;
      for (let i = 0; i < uCountC; i++) {
        const cu = cuC[i], su = suC[i], cud = cuCd[i], sud = suCd[i];
        for (let j = 0; j < vCountC; j++) {
          const v = dvC / 2 + j * dvC, sv = svC[j], d1 = cvC[j], svd = svCd[j], d1d = cvCd[j];
          const d2 = sv * su, ridge = 1 + .035 * Math.sin(24 * v + 2 * d2 + phase) * sv;
          const px = .44 + .32 * sv * cu * ridge, py = .29 + .19 * d1 * ridge, pz = cz + .27 * d2 * ridge;

          const d2u = sv * sud, ridgeU = 1 + .035 * Math.sin(24 * v + 2 * d2u + phase) * sv;
          const ax = .44 + .32 * sv * cud * ridgeU - px, ay = .29 + .19 * d1 * ridgeU - py, az = cz + .27 * d2u * ridgeU - pz;

          const d2v = svd * su, ridgeV = 1 + .035 * Math.sin(24 * (v + 1e-3) + 2 * d2v + phase) * svd;
          const bx = .44 + .32 * svd * cu * ridgeV - px, by = .29 + .19 * d1d * ridgeV - py, bz = cz + .27 * d2v * ridgeV - pz;

          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
          let invLen = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
          if (nx * (px - .44) + ny * (py - .29) + nz * (pz - cz) < 0) invLen = -invLen;
          out[offset++] = px; out[offset++] = py; out[offset++] = pz;
          out[offset++] = nx * invLen; out[offset++] = ny * invLen; out[offset++] = nz * invLen;
          out[offset++] = 0;
        }
      }
    }

    const stem = [];
    studyLineFlat(stem, .34, .3, 0, .21, .79, 0, .08, false, stemSteps);
    out.set(stem, offset);
    return out;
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
