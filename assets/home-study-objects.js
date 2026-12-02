'use strict';

// Original point meshes, all bounded by the same unit sphere as the torus.
const studyForms = [
  { name: 'nested torus', points: null },
  { name: 'octahedron in a cube cage', points: [] },
  { name: 'gyroscope', points: [] },
  { name: 'double helix', points: [] },
];

function studyTube(points, center, radius, outer, steps = 160) {
  for (let i = 0; i < steps; i++) {
    const t = i / steps, p = center(t), q = center(t + .0001);
    const length = Math.hypot(q[0]-p[0], q[1]-p[1], q[2]-p[2]) || 1;
    const tangent = q.map((v, j) => (v-p[j])/length);
    const axis = Math.abs(tangent[1]) < .9 ? [0,1,0] : [1,0,0];
    const n = [tangent[1]*axis[2]-tangent[2]*axis[1], tangent[2]*axis[0]-tangent[0]*axis[2], tangent[0]*axis[1]-tangent[1]*axis[0]];
    const norm = Math.hypot(...n); for (let j=0;j<3;j++) n[j]/=norm;
    const binormal = [tangent[1]*n[2]-tangent[2]*n[1], tangent[2]*n[0]-tangent[0]*n[2], tangent[0]*n[1]-tangent[1]*n[0]];
    for (let a=0;a<Math.PI*2;a+=Math.PI/4) {
      const normal = n.map((v,j) => v*Math.cos(a)+binormal[j]*Math.sin(a));
      points.push([...p.map((v,j)=>v+normal[j]*radius), ...normal, outer]);
    }
  }
}

// Flat-shaded octahedron, framed by twelve independently rotating cube edges.
for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) {
  for (let a=0;a<=36;a++) for (let b=0;b<=36-a;b++) {
    studyForms[1].points.push([.66*x*a/36,.66*y*b/36,.66*z*(1-(a+b)/36),x/Math.sqrt(3),y/Math.sqrt(3),z/Math.sqrt(3),false]);
  }
}
for (let axis=0;axis<3;axis++) for (const a of [-.52,.52]) for (const b of [-.52,.52]) {
  studyTube(studyForms[1].points, t => {
    const p=[a,b]; p.splice(axis,0,-.52+t*1.04); return p;
  }, .015, true, 90);
}

// A shaded globe floats inside three perpendicular orbital rings.
for (let u=0;u<Math.PI*2;u+=.065) for (let v=.035;v<Math.PI;v+=.055) {
  const normal=[Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u)];
  studyForms[2].points.push([...normal.map(n=>n*.51),...normal,false]);
}
for (let axis=0;axis<3;axis++) studyTube(studyForms[2].points, t => {
  const p=[.89*Math.cos(t*Math.PI*2),.89*Math.sin(t*Math.PI*2)];p.splice(axis,0,0);return p;
},.025,true);

// Two winding strands and rungs inside a spare octagonal frame.
for (const phase of [0,Math.PI]) studyTube(studyForms[3].points, t => [
  .37*Math.cos(t*Math.PI*4+phase),(t-.5)*1.24,.37*Math.sin(t*Math.PI*4+phase),
],.055,false,230);
for (let rung=0;rung<=16;rung++) {
  const t=rung/16, angle=t*Math.PI*4;
  studyTube(studyForms[3].points, s => [(.74*s-.37)*Math.cos(angle),(t-.5)*1.24,(.74*s-.37)*Math.sin(angle)],.018,false,44);
}
for (const y of [-.67,.67]) for (let edge=0;edge<8;edge++) {
  const a=edge*Math.PI/4,b=(edge+1)*Math.PI/4;
  studyTube(studyForms[3].points,t=>[.58*((1-t)*Math.cos(a)+t*Math.cos(b)),y,.58*((1-t)*Math.sin(a)+t*Math.sin(b))],.013,true,40);
}
for (let edge=0;edge<4;edge++) {
  const angle=edge*Math.PI/2;
  studyTube(studyForms[3].points,t=>[.58*Math.cos(angle),(t-.5)*1.34,.58*Math.sin(angle)],.013,true,90);
}

// Websites page only (index 4, never picked at random): a browser window with a cursor in front.
studyForms.push({ name: 'browser window', points: [], sway: true });
{
  const pts = studyForms[4].points, W = .82, H = .56;
  const line = (x1, y1, x2, y2, r, z = 0, steps = 70) => studyTube(pts, t => [x1 + (x2-x1)*t, y1 + (y2-y1)*t, z], r, false, steps);
  const fill = (x1, y1, x2, y2, gap = .028) => { for (let x = x1; x <= x2; x += gap) for (let y = y1; y <= y2; y += gap) pts.push([x, y, -.02, 0, 0, 1, false]); };
  line(-W,-H,W,-H,.03); line(W,-H,W,H,.03,0,50); line(W,H,-W,H,.03); line(-W,H,-W,-H,.03,0,50);
  fill(-W,-H,W,-.38); line(-W,-.36,W,-.36,.014);
  for (const x of [-.7,-.59,-.48]) for (let u = 0; u < Math.PI*2; u += .5) for (let v = .3; v < Math.PI; v += .5) {
    const n = [Math.sin(v)*Math.cos(u), Math.cos(v), Math.sin(v)*Math.sin(u)];
    pts.push([x + n[0]*.045, -.46 + n[1]*.045, .03 + n[2]*.045, ...n, false]);
  }
  line(-.66,-.2,.08,-.2,.035);
  for (const [y, end] of [[-.06,.04],[.04,-.04],[.14,.1]]) line(-.66,y,end,y,.014);
  fill(.2,-.24,.66,.18); line(.2,-.24,.66,-.24,.014,.0,30); line(.66,-.24,.66,.18,.014,0,30); line(.66,.18,.2,.18,.014,0,30); line(.2,.18,.2,-.24,.014,0,30);
  line(-.66,.36,-.3,.36,.045,0,40);
  const arrow = [[0,0],[0,.32],[.08,.25],[.14,.37],[.19,.35],[.13,.23],[.23,.23],[0,0]].map(([x,y]) => [.28 + x, .14 + y]);
  for (let i = 0; i < arrow.length-1; i++) line(...arrow[i], ...arrow[i+1], .02, .24, 30);
}

// AI page only (index 5, locked): a brain seen from the side, rocking gently. Two folded hemispheres, cerebellum and brain stem.
studyForms.push({ name: 'brain', points: [], sway: true });
{
  const pts = studyForms[5].points;
  // Sample a surface P(u,v) and shade it with its true normal, so the folds catch light.
  const surface = (P, center, du = .05, dv = .05) => {
    for (let u = 0; u < Math.PI*2; u += du) for (let v = dv/2; v < Math.PI; v += dv) {
      const p = P(u, v), pu = P(u + 1e-3, v), pv = P(u, v + 1e-3);
      const a = pu.map((x, j) => x - p[j]), b = pv.map((x, j) => x - p[j]);
      let n = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
      const len = Math.hypot(...n) || 1; n = n.map(x => x/len);
      if (n.reduce((sum, x, j) => sum + x*(p[j]-center[j]), 0) < 0) n = n.map(x => -x);
      pts.push([...p, ...n, false]);
    }
  };
  // x: front (-) to back (+); y: up (-) to down (+); z: left to right.
  for (const side of [-1, 1]) {
    const c = [0, -.06, side*.17];
    surface((u, v) => {
      const d = [Math.sin(v)*Math.cos(u), Math.cos(v), Math.sin(v)*Math.sin(u)];
      const fold = 1 + .07*Math.sin(11*u + 3*Math.sin(6*v + side)) * Math.sin(9*v + 2*Math.cos(4*u));
      const underside = d[1] - .22 * Math.max(0, d[1] - .15);
      return [c[0] + .8*d[0]*fold, c[1] + .52*underside*fold, c[2] + .33*d[2]*fold];
    }, c);
  }
  // Nest each lower lobe into its hemisphere and overlap the two at the center.
  for (const side of [-1, 1]) {
    const center = [.44, .29, side*.11];
    surface((u, v) => {
      const d = [Math.sin(v)*Math.cos(u), Math.cos(v), Math.sin(v)*Math.sin(u)];
      const ridge = 1 + .035*Math.sin(24*v + 2*d[2] + side*.5)*Math.sin(v);
      return [center[0] + .32*d[0]*ridge, center[1] + .19*d[1]*ridge, center[2] + .27*d[2]*ridge];
    }, center, .09, .065);
  }
  studyTube(pts, t => [.34 - .13*t, .3 + .49*t, 0], .08, false, 60);
}
