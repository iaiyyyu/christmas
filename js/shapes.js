// 树顶的形状和挂件的形状。树顶先在一块小画布上画出剪影，再变成有厚度、有受光面的点。
// 坐标：x 向右、y 向上、z 朝外（朝着看的人）。

import { makeModel } from './import.js';
export { prepareImage } from './import.js';
const TAU = Math.PI * 2;

// ---------- 树顶 ----------
// 画在 [-1,1] 的方框里，y 朝上。natural=true 时用它自己的颜色，否则统一用一种颜色。
function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); }
function ell(ctx, x, y, rx, ry, a = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, TAU); ctx.fill(); }
function line(ctx, pts, w) { ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
function starPts(n, ro, ri, rot = Math.PI / 2) { const p = []; for (let k = 0; k < n * 2; k++) { const a = rot + k / (n * 2) * TAU, r = k % 2 ? ri : ro; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; }

// ---------- 自己导入的图片 ----------
export const MINE = { top: null, deco: null, decoModel: null };
export function setMine(slot, cv) {   // 图片在 import.js 里变成粒子模型
  const M = makeModel(cv, slot === 'top' ? 15000 : 5000); if (!M) throw new Error('empty');
  MINE[slot] = cv; if (slot === 'top') MODEL.mine = M; else MINE.decoModel = M;
}

// ---------- 鹿：用参数画出来的剪影（选的是第 8 版：扬蹄直立、大鹿角） ----------
const D2R = Math.PI / 180;
const P = (x, y) => [x, y];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const dirv = (deg, l) => [Math.cos(deg * D2R) * l, Math.sin(deg * D2R) * l];
function spline(c, pts, closed = true) {   // 过所有点的平滑曲线
  const n = pts.length, g = i => pts[(i + n) % n];
  c.beginPath(); c.moveTo(...pts[0]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = closed ? g(i - 1) : pts[Math.max(0, i - 1)], p1 = g(i), p2 = closed ? g(i + 1) : pts[Math.min(n - 1, i + 1)], p3 = closed ? g(i + 2) : pts[Math.min(n - 1, i + 2)];
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) c.closePath();
}
function taper(c, pts, w0, w1) {   // 一头粗一头细的肢体
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * i / (n - 1)) / 2, nx = -dy / l * w, ny = dx / l * w;
    L.push([pts[i][0] + nx, pts[i][1] + ny]); R.push([pts[i][0] - nx, pts[i][1] - ny]);
  }
  spline(c, [...L, ...R.reverse()]); c.fill();
  for (let i = 0; i < n; i++) { const w = (w0 + (w1 - w0) * i / (n - 1)) / 2; c.beginPath(); c.arc(pts[i][0], pts[i][1], w, 0, TAU); c.fill(); }
}
function chain(root, segs) { const pts = [root]; let p = root; for (const [a, l] of segs) { p = add(p, dirv(a, l)); pts.push(p); } return pts; }
const rot = (p, o, a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

// 一只鹿：身体、脖子、头、耳朵、四条腿、尾巴、鹿角都由参数决定
function deer(c, o) {
  const k = o.scale || 1, cx = o.x || 0, cy = o.y || 0, L = 0.9 * k * (o.long || 1), H = 0.36 * k * (o.deep || 1), tilt = o.tilt || 0, O = [cx, cy];
  const B = (x, y) => rot([cx + x * L, cy + y * H], O, tilt);
  const near = o.color || '#e2b765', far = o.far || '#a8803e';
  const legW = (o.legW || 1) * 0.062 * k, hl = H * 1.3 * (o.legLen || 1);
  const sh = B(-0.32, -0.15), hp = B(0.33, -0.02);
  const leg = (root, segs, w0, w1, col) => { c.fillStyle = col; const pts = chain(root, segs); taper(c, pts, w0, w1); const e = pts[pts.length - 1]; c.beginPath(); c.ellipse(e[0], e[1] - 0.005, w1 * 0.75, w1 * 0.55, 0, 0, TAU); c.fill(); return pts; };
  const F = o.front || [[-92, 0.5], [-90, 0.62]], F2 = o.front2 || F.map(([a, l]) => [a + 8, l]);
  const Hd = o.hind || [[-102, 0.55], [-62, 0.5], [-95, 0.55]], H2 = o.hind2 || Hd.map(([a, l]) => [a - 8, l]);
  const sc = segs => segs.map(([a, l]) => [a + (o.world ? 0 : tilt), l * hl]);
  // 远侧的腿
  leg(add(sh, [0.05 * k, 0]), sc(F2), legW * 1.5, legW * 0.52, far);
  leg(add(hp, [-0.05 * k, 0.02 * k]), sc(H2), legW * 2, legW * 0.52, far);
  // 远侧鹿角
  const nb = B(-0.4, 0.32), nA = (o.neck != null ? o.neck : 118) + (o.world ? 0 : tilt), nL = (o.neckLen || 0.42) * k;
  const hb = add(nb, dirv(nA, nL)), hA = (o.head != null ? o.head : 205) + (o.world ? 0 : tilt);
  if (o.antler !== 'none') antlers(c, add(hb, dirv(hA + 160, 0.03 * k)), k * (o.antlerK || 1), o, far, true);
  // 身体
  c.fillStyle = near;
  spline(c, [B(-0.47, 0.3), B(-0.28, 0.48), B(0.1, 0.36), B(0.42, 0.4), B(0.54, 0.12), B(0.44, -0.26), B(0.25, -0.3), B(0.02, -0.26), B(-0.3, -0.46), B(-0.52, -0.12)]); c.fill();
  // 脖子、头
  taper(c, [B(-0.36, 0.05), add(B(-0.38, 0.3), dirv(nA, nL * 0.5)), hb], H * 0.95, H * 0.42);
  const tip = add(hb, dirv(hA, 0.27 * k * (o.headLen || 1)));
  taper(c, [add(hb, dirv(hA + 180, 0.02 * k)), add(hb, dirv(hA, 0.15 * k)), tip], H * 0.55, H * 0.22);
  c.beginPath(); const ea = hA + (o.earA || 140), eb = add(hb, dirv(hA + 90, 0.04 * k));   // 耳朵
  const et = add(eb, dirv(ea, 0.14 * k * (o.ear || 1)));
  c.moveTo(...add(eb, dirv(ea + 90, 0.03 * k))); c.quadraticCurveTo(...add(add(eb, et).map(v => v / 2), dirv(ea + 90, 0.05 * k * (o.ear || 1))), ...et);
  c.quadraticCurveTo(...add(add(eb, et).map(v => v / 2), dirv(ea - 90, 0.02 * k)), ...add(eb, dirv(ea - 90, 0.02 * k))); c.fill();
  // 近侧腿
  leg(sh, sc(F), legW * 1.7, legW * 0.55, near);
  leg(hp, sc(Hd), legW * 2.3, legW * 0.55, near);
  c.fillStyle = near; { const q = B(0.38, -0.02); c.beginPath(); c.ellipse(q[0], q[1], H * 0.3, H * 0.44, (tilt - 20) * D2R, 0, TAU); c.fill(); }   // 后腿根的肌肉
  // 尾巴
  const tb = B(0.52, 0.32); taper(c, [tb, add(tb, dirv(30 + tilt + (o.tailA || 0), 0.06 * k * (o.tail || 1))), add(tb, dirv(60 + tilt + (o.tailA || 0), 0.1 * k * (o.tail || 1)))], 0.06 * k, 0.02 * k);
  if (o.antler !== 'none') antlers(c, hb, k * (o.antlerK || 1), o, o.horn || near, false);
  // 眼睛、斑点等镂空
  c.globalCompositeOperation = 'destination-out';
  const eye = add(hb, dirv(hA, 0.09 * k)); c.beginPath(); c.ellipse(...add(eye, dirv(hA + 90, 0.025 * k)), 0.016 * k, 0.011 * k, hA * D2R, 0, TAU); c.fill();
  if (o.spots) for (const [x, y, r] of o.spots) { const q = B(x, y); c.beginPath(); c.arc(q[0], q[1], r * k, 0, TAU); c.fill(); }
  if (o.cuts) { c.lineWidth = 0.014; c.strokeStyle = '#000'; for (const seg of o.cuts) { c.beginPath(); seg.forEach((p, i) => { const q = B(...p); i ? c.lineTo(...q) : c.moveTo(...q); }); c.stroke(); } }
  c.globalCompositeOperation = 'source-over';
  return { hb, hA, tip, sh, hp };
}
function antlers(c, base, k, o, col, isFar) {
  c.fillStyle = col; c.strokeStyle = col;
  const style = o.antler || 'branch', back = (o.antlerA != null ? o.antlerA : 78) + (o.world ? 0 : (o.tilt || 0)) + (isFar ? -14 : 0), w = 0.042 * k * (o.antlerW || 1); k *= 1.25;
  const off = isFar ? dirv(back + 90, 0.04 * k) : [0, 0], b0 = add(base, off);
  if (style === 'branch' || style === 'stars') {
    const beam = chain(b0, [[back + 18, 0.14 * k], [back, 0.16 * k], [back - 22, 0.16 * k], [back - 45, 0.12 * k]]);
    taper(c, beam, w, w * 0.45);
    const tines = [[1, back + 60, 0.12], [2, back + 48, 0.14], [3, back + 30, 0.1]];
    if (!isFar) tines.push([1, back + 140, 0.07]);
    for (const [i, a, l] of tines) { const t = chain(beam[i], [[a, l * 0.6 * k], [a - 15, l * 0.4 * k]]); taper(c, t, w * 0.8, w * 0.35);
      if (style === 'stars') starAt(c, t[t.length - 1], 0.035 * k); }
    if (style === 'stars') starAt(c, beam[beam.length - 1], 0.04 * k);
  } else if (style === 'curl') {   // 卷曲的、像装饰艺术的鹿角
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = (back + 10 - t * 200) * D2R, r = (0.05 + 0.25 * t) * k; pts.push(add(b0, [Math.cos(a) * r * 0.9 - 0.08 * k * t, Math.sin(a) * r + 0.25 * k * t])); }
    taper(c, pts, w, w * 0.5);
  } else if (style === 'snow') {   // 雪花一样的鹿角
    const beam = chain(b0, [[back + 10, 0.18 * k], [back, 0.18 * k], [back - 10, 0.12 * k]]);
    taper(c, beam, w, w * 0.5);
    for (let i = 1; i < beam.length; i++) for (const s of [1, -1]) { const t = chain(beam[i], [[back + s * 50, 0.08 * k]]); taper(c, t, w * 0.6, w * 0.3); }
  } else if (style === 'simple') {
    const beam = chain(b0, [[back + 15, 0.16 * k], [back - 10, 0.16 * k]]); taper(c, beam, w, w * 0.4);
    taper(c, chain(beam[1], [[back + 55, 0.1 * k]]), w * 0.7, w * 0.3);
  }
}
function starAt(c, p, r) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k / 10 * TAU, rr = k % 2 ? r * 0.42 : r; const q = [p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr]; k ? c.lineTo(...q) : c.moveTo(...q); } c.closePath(); c.fill(); }

const RAMP = { world: true, tilt: -55, y: 0.05, neck: 100, head: 205, neckLen: 0.4, tailA: 50, tail: 1.5,
  hind: [[-112, 0.42], [-70, 0.42], [-100, 0.5]], hind2: [[-145, 0.4], [-90, 0.4], [-128, 0.42]],
  front: [[160, 0.56], [-105, 0.58]], front2: [[132, 0.56], [-140, 0.54]] };

// 先在一块大画布上画一次量出范围，再缩放到 [-1,1] 的方框里
const FIT = {};
function fitDraw(c, key, fn) {
  if (!FIT[key]) { const N = 600, cv = document.createElement('canvas'); cv.width = cv.height = N; const b = cv.getContext('2d', { willReadFrequently: true });
    b.translate(N / 2, N / 2); b.scale(N / 6, -N / 6); fn(b, h => h);
    const d = b.getImageData(0, 0, N, N).data; let x0 = N, y0 = N, x1 = 0, y1 = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const u = v => (v - N / 2) / (N / 6); FIT[key] = { cx: (u(x0) + u(x1)) / 2, cy: -(u(y0) + u(y1)) / 2, s: 1.96 / Math.max(u(x1) - u(x0), u(y1) - u(y0)) }; }
  const f = FIT[key]; c.save(); c.scale(f.s, f.s); c.translate(-f.cx, -f.cy); fn(c); c.restore();
}

// ---------- 画剪影用的小工具 ----------
const HOLE = (c, fn) => { c.globalCompositeOperation = 'destination-out'; fn(); c.globalCompositeOperation = 'source-over'; };
function bez(c, segs) { c.beginPath(); c.moveTo(...segs[0]); for (const q of segs.slice(1)) q.length === 6 ? c.bezierCurveTo(...q) : q.length === 4 ? c.quadraticCurveTo(...q) : c.lineTo(...q); c.closePath(); c.fill(); }
// 一把羽毛：从翅根沿着翅骨排开，一片压一片，中间留一道细缝
function feathers(c, root, a0, a1, l0, l1, n, w, bone = 0.3, boneA = null) {
  for (let i = n - 1; i >= 0; i--) { const t = i / (n - 1), a = a0 + (a1 - a0) * t, l = l0 + (l1 - l0) * Math.pow(t, 0.8);
    const b = add(root, dirv(boneA != null ? boneA : a0, bone * (1 - t))), m = add(b, dirv(a + 7, l * 0.55)), e = add(b, dirv(a, l));
    HOLE(c, () => taper(c, [b, m, e], w * 1.32, w * 0.72)); taper(c, [b, m, e], w, w * 0.4); }
}
// 蝴蝶结：两个饱满的圈、两条带燕尾的飘带、中间一个结
export function bowShape(c, main, dark) {
  for (const m of [1, -1]) {
    c.fillStyle = dark; bez(c, [[0.05 * m, 0.1], [0.2 * m, -0.2, 0.3 * m, -0.5, 0.42 * m, -0.92], [0.5 * m, -0.74], [0.68 * m, -0.86], [0.52 * m, -0.4, 0.3 * m, -0.05, 0.12 * m, 0.16]]);
    HOLE(c, () => { c.lineWidth = 0.05; bezStroke(c, [[0.02 * m, 0.0], [0.5 * m, -0.25, 1.02 * m, -0.12, 0.98 * m, 0.34]]); });
    c.fillStyle = main; bez(c, [[0, 0.22], [0.24 * m, 0.62, 0.72 * m, 0.86, 0.92 * m, 0.62], [1.06 * m, 0.4, 0.98 * m, 0.0, 0.8 * m, -0.08], [0.5 * m, -0.16, 0.2 * m, 0.02, 0, 0.16]]);
    HOLE(c, () => { bez(c, [[0.3 * m, 0.3], [0.5 * m, 0.52, 0.7 * m, 0.6, 0.76 * m, 0.48], [0.82 * m, 0.32, 0.74 * m, 0.14, 0.62 * m, 0.14], [0.48 * m, 0.14, 0.38 * m, 0.22, 0.3 * m, 0.3]]); });
    c.fillStyle = dark; bez(c, [[0.35 * m, 0.3], [0.5 * m, 0.46, 0.66 * m, 0.53, 0.71 * m, 0.45], [0.76 * m, 0.32, 0.7 * m, 0.19, 0.61 * m, 0.19], [0.5 * m, 0.19, 0.42 * m, 0.24, 0.35 * m, 0.3]]);
  }
  HOLE(c, () => ell(c, 0, 0.18, 0.19, 0.21)); c.fillStyle = main; ell(c, 0, 0.18, 0.145, 0.165);
}
function bezStroke(c, segs) { c.beginPath(); c.moveTo(...segs[0]); for (const q of segs.slice(1)) c.bezierCurveTo(...q); c.stroke(); }

function bowFill(c) { for (const m of [1, -1]) { bez(c, [[0, 0.3], [0.24 * m, 0.7, 0.8 * m, 0.95, 1.0 * m, 0.66], [1.12 * m, 0.4, 1.0 * m, -0.1, 0.8 * m, -0.16], [0.5 * m, -0.24, 0.2 * m, -0.05, 0, 0.05]]); bez(c, [[0, 0.1], [0.2 * m, -0.2, 0.3 * m, -0.5, 0.4 * m, -1.0], [0.72 * m, -0.92], [0.56 * m, -0.4, 0.3 * m, -0.05, 0.14 * m, 0.2]]); } }

export const TOPPERS = {
  star: { name: '五角星', size: 0.17, style: 'facet', metal: 'gold' },
  north: { name: '北极星', size: 0.24, metal: 'gold', style: 'facet', bevel: 0.9, thick: 0.07,
    draw(c, col) { c.fillStyle = col('#e9c46a'); const p = [], R8 = [1, 0.4, 0.62, 0.4, 0.8, 0.4, 0.62, 0.4];
      for (let k = 0; k < 8; k++) { const a = Math.PI / 2 + k / 8 * TAU; p.push([Math.cos(a) * R8[k], Math.sin(a) * R8[k]]);
        const b = a + TAU / 16; p.push([Math.cos(b) * 0.17, Math.sin(b) * 0.17]); }
      poly(c, p); } },
  deer: { name: '小鹿', size: 0.4, metal: 'gold', model: 1, sink: 0.06, plinth: 1 },
  bird: { name: '白鸽', size: 0.35, metal: 'snow', model: 1, sink: 0.1 },
  angel: { name: '天使', size: 0.39, metal: 'gold', model: 1, sink: 0.18 },
  bow: { name: '大蝴蝶结', size: 0.3, metal: 'red', model: 1, sink: 0.16 },
  snowflake: { name: '雪花', size: 0.31, metal: 'silver', model: 1, sink: 0.12 },
  heart: { name: '爱心', size: 0.18, metal: 'red', style: 'pillow', thick: 0.06, bevel: 0.35,
    draw(c, col) { c.fillStyle = col('#c8243a'); const p = [];
      for (let i = 0; i < 80; i++) { const t = i / 80 * TAU, s = Math.sin(t); p.push([16 * s * s * s / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.08]); }
      poly(c, p); } },
  moon: { name: '月亮', size: 0.29, metal: 'gold', model: 1, sink: 0.12 },
  bell: { name: '铃铛', size: 0.34, metal: 'gold', model: 1, sink: 0.15 },
  snowman: { name: '雪人', size: 0.35, metal: 'natural', model: 1, sink: 0.14 },
  mine: { name: '我的图片', size: 0.34, sink: 0.1, metal: 'natural', own: 1 },
  none: { name: '不要' },
};
TOPPERS.star.draw = (c, col) => { c.fillStyle = col('#e9c46a'); poly(c, starPts(5, 1, 0.41)); };

// 小图标：把真正要挂上去的那些点，按同样的打光画成一张小图，所以选的时候看到的就是挂上去的样子
export function iconFromPoints(pts, px = 112, tint = null, turn = 0) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; if (!pts.length) return cv;
  const c = cv.getContext('2d'), id = c.createImageData(px, px), d = id.data, zb = new Float32Array(px * px).fill(-1e9), ct = Math.cos(turn), st = Math.sin(turn);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const Q = pts.map(q => { const x = q[0] * ct - q[2] * st, z = q[0] * st + q[2] * ct; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); return [x, q[1], z]; });
  const k = px * 0.86 / Math.max(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = pts[0].length === 10 ? Math.max(1, px * 0.0105) : Math.max(1.2, px * 0.016, px * 1.15 / Math.sqrt(pts.length)), L = [-0.49, 0.58, 0.65];
  pts.forEach((q, i) => {
    const nx = q[3] * ct - q[5] * st, ny = q[4], nz = q[3] * st + q[5] * ct; if (nz < -0.05) return;
    const df = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), a = tint || [q[6], q[7], q[8]], sp = 0.55 * Math.pow(df, 26);
    const ao = q.length === 10 ? q[9] : 1, col = a.map((v, j) => 255 * Math.pow(Math.min(1, ao * v * (0.28 + 1.0 * Math.pow(df, 1.3)) + sp * [1, 0.95, 0.85][j]), 1 / 2.2));
    const X = px / 2 + (Q[i][0] - mx) * k, Y = px / 2 - (Q[i][1] - my) * k, z = Q[i][2];
    for (let y = Math.ceil(Y - r); y <= Y + r; y++) for (let x = Math.ceil(X - r); x <= X + r; x++) { if (x < 0 || y < 0 || x >= px || y >= px || (x - X) ** 2 + (y - Y) ** 2 > r * r) continue; const p = y * px + x; if (z < zb[p]) continue; zb[p] = z; d[p * 4] = col[0]; d[p * 4 + 1] = col[1]; d[p * 4 + 2] = col[2]; d[p * 4 + 3] = 255; }
  });
  c.putImageData(id, 0, 0); return cv;
}
const rnd = (sd = 7) => () => (sd = (sd * 16807) % 2147483647) / 2147483647;
export function topperIcon(type, metal, px = 112) { return iconFromPoints(topperPoints(type, rnd(), 16000), px, metal === 'natural' ? null : (METALS[metal] || METALS.gold).c); }
export function decoIcon(type, colorKey, px = 112) {
  const T = DECOS[type];
  if (T.light) { const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'), k = (LIGHT_COLORS[colorKey] || LIGHT_COLORS.warm).map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)).join(), g = c.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px * 0.42);
    g.addColorStop(0, '#fff'); g.addColorStop(0.12, `rgba(${k},1)`); g.addColorStop(0.3, `rgba(${k},.35)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(0, 0, px, px); return cv; }
  return iconFromPoints(T.make(rnd(11), DECO_COLORS[colorKey] || DECO_COLORS[T.defaultColor || 'red'], 1, 9), px, null, T.flat ? 0 : 0.45);
}

// 有模型的树顶：点是事先从图片里算好的（位置、朝向、明暗、颜色），由疏到密排好，取前面任意多个都是均匀的
const MODEL = {};
export const modelReady = k => !TOPPERS[k] || !TOPPERS[k].model || !!MODEL[k];
export async function loadModel(k) {
  if (modelReady(k)) return;
  const s = atob((await import(`./models/${k}.js`)).default), n = s.length / 10, at = (j, i) => s.charCodeAt(j * n + i);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), ao = new Float32Array(n); let miny = 9;
  for (let i = 0; i < n; i++) {                                    // 每个点 10 个字节，按列存，前 6 列是位置
    for (let j = 0; j < 3; j++) pos[i * 3 + j] = ((at(j * 2, i) + at(j * 2 + 1, i) * 256) / 65535 * 2 - 1) * 1.25;
    const x = (at(6, i) - 128) / 127, y = (at(7, i) - 128) / 127, c = at(9, i);
    nor[i * 3] = x; nor[i * 3 + 1] = y; nor[i * 3 + 2] = Math.sqrt(Math.max(0, 1 - x * x - y * y)); ao[i] = Math.min(at(8, i) / 255, 0.99);
    col[i * 3] = ((c >> 5) / 7) ** 2; col[i * 3 + 1] = ((c >> 2 & 7) / 7) ** 2; col[i * 3 + 2] = ((c & 3) / 3) ** 2; miny = Math.min(miny, pos[i * 3 + 1]);
  }
  MODEL[k] = { n, pos, nor, col, ao, miny };
}
function modelPoints(k, R, n) {
  const M = MODEL[k], T = TOPPERS[k], out = []; if (!M) return out; const S = T.size, J = T.metal === 'natural' ? 0.1 : 0.3;
  for (let i = 0, m = Math.min(n, M.n); i < m; i++) { const j = i * 3;
    let x = M.nor[j] + (R() - 0.5) * J, y = M.nor[j + 1] + (R() - 0.5) * J, z = M.nor[j + 2]; const l = Math.hypot(x, y, z);   // 每粒朝向差一点点，转起来才会一粒一粒地闪
    out.push([M.pos[j] * S, M.pos[j + 1] * S, M.pos[j + 2] * S, x / l, y / l, z / l, M.col[j], M.col[j + 1], M.col[j + 2], M.ao[i]]); }
  if (T.plinth) for (let i = 0, m = Math.round(n * 0.22), y0 = M.miny * S; i < m; i++) {   // 脚下一块小圆台，不然几只蹄子是悬空的
    const a = R() * TAU, t = R() < 0.45 ? 1 : -R(), r = t === 1 ? Math.sqrt(R()) : 1, w = 0.18 * (r + (t < 1 ? 0.06 * Math.sin(-t * Math.PI) : 0)), ny = t === 1 ? 1 : 0.25, k = Math.sqrt(1 - ny * ny);
    out.push([Math.cos(a) * w - 0.02, y0 + 0.004 + (t === 1 ? 0 : t * 0.036), Math.sin(a) * w * 0.55, Math.cos(a) * k, ny, Math.sin(a) * k, 0.72, 0.68, 0.6, r > 0.93 && t === 1 ? 0.95 : 0.6]); }
  out.fat = M.fat || 1; out.lift = -(T.sink || 0.05) - M.miny * S; return out;
}

// 树顶变成点：返回 [x,y,z, nx,ny,nz, r,g,b] 的列表，以树尖上的“星心”为原点
export function topperPoints(type, R, n) {
  const T = TOPPERS[type]; if (T && (T.model || T.own)) return modelPoints(type, R, n);
  if (!T || !T.draw) return [];
  const out = [];
  if (type === 'star') {                      // 五角星用真正的棱面，最锐利
    const ro = 0.17, ri = 0.07, d = 0.065, rim = [], tris = [];
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + Math.PI / 2, r = k % 2 ? ri : ro; rim.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
    for (const side of [1, -1]) for (let k = 0; k < 10; k++) {
      const A = [0, 0, side * d], B = rim[k], C = rim[(k + 1) % 10];
      const e1 = B.map((v, j) => v - A[j]), e2 = C.map((q, j) => q - A[j]);
      let nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const cc = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
      if (nn[0] * cc[0] + nn[1] * cc[1] + nn[2] * cc[2] < 0) nn = nn.map(q => -q);
      const l = Math.hypot(...nn); tris.push([A, B, C, nn.map(q => q / l)]);
    }
    const gold = [0.82, 0.6, 0.22];
    for (let i = 0; i < n; i++) {
      const [A, B, C, nn] = tris[(R() * tris.length) | 0];
      let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      if (R() < 0.3) { if (R() < 0.5) b = 0; else a = 1 - b; }
      out.push([A[0] + (B[0] - A[0]) * a + (C[0] - A[0]) * b, A[1] + (B[1] - A[1]) * a + (C[1] - A[1]) * b, A[2] + (B[2] - A[2]) * a + (C[2] - A[2]) * b, ...nn, ...gold]);
    }
    return out;
  }
  return relief('top-' + type, T, c => T.draw(c, h => h), R, n);
}
const RC = new Map();
// 剪影变浮雕：画到画布上，按到边缘的距离鼓起来（facet 是斜面，pillow 是圆鼓鼓的）
function relief(key, T, drawFn, R, n) {
  const out = [];
  let M = key && RC.get(key); if (!M) { M = reliefMap(T, drawFn); if (key) RC.set(key, M); }
  const { N, S, px, hgt, cells, edges, img, lift } = M; out.lift = lift; if (!cells.length) return out;
  const lin = v => Math.pow(v / 255, 2.2);
  for (let k = 0; k < n; k++) {
    const fromEdge = edges.length && R() < (T.edge || 0.3), list = fromEdge ? edges : cells;
    const i = list[(R() * list.length) | 0], x = i % N, y = (i / N) | 0;
    const gx = (hgt[i + 1] - hgt[i - 1]) / (2 * px), gy = -(hgt[i + N] - hgt[i - N]) / (2 * px);
    const wx = ((x + R()) / N * 2 - 1) * S / 0.98, wy = -((y + R()) / N * 2 - 1) * S / 0.98;
    const front = R() < 0.5 ? 1 : -1, h = hgt[i] * front;
    let nx = -gx, ny = -gy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz = front / l;
    out.push([wx, wy, h, nx, ny, nz, lin(img[i * 4]), lin(img[i * 4 + 1]), lin(img[i * 4 + 2])]);
  }
  return out;
}
function reliefMap(T, drawFn) {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { willReadFrequently: true });
  c.translate(N / 2, N / 2); c.scale(N / 2 * 0.98, -N / 2 * 0.98); drawFn(c);
  const img = c.getImageData(0, 0, N, N).data, inside = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) inside[i] = img[i * 4 + 3] > 110 ? 1 : 0;
  const dist = new Float32Array(N * N), BIG = 1e9, S2 = Math.SQRT2;
  for (let i = 0; i < N * N; i++) dist[i] = inside[i] ? BIG : 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!dist[i]) continue;
    let d = dist[i]; if (x > 0) d = Math.min(d, dist[i - 1] + 1); else d = Math.min(d, 1); if (y > 0) { d = Math.min(d, dist[i - N] + 1); if (x > 0) d = Math.min(d, dist[i - N - 1] + S2); if (x < N - 1) d = Math.min(d, dist[i - N + 1] + S2); } else d = Math.min(d, 1); dist[i] = d; }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; if (!dist[i]) continue;
    let d = dist[i]; if (x < N - 1) d = Math.min(d, dist[i + 1] + 1); if (y < N - 1) { d = Math.min(d, dist[i + N] + 1); if (x < N - 1) d = Math.min(d, dist[i + N + 1] + S2); if (x > 0) d = Math.min(d, dist[i + N - 1] + S2); } dist[i] = d; }
  const S = T.size, px = 2 * S / (N * 0.98), bev = (T.bevel || 0.2) * N / 2, th = T.thick || 0.05;
  const hgt = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { if (!inside[i]) continue; const k = Math.min(dist[i] / bev, 1);
    hgt[i] = th * (T.style === 'facet' ? k : Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k)))); }
  const cells = [], edges = []; let miny = 1e9;
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (inside[y * N + x]) { cells.push(y * N + x); if (dist[y * N + x] <= 1.6) edges.push(y * N + x); miny = Math.min(miny, -((y + 0.5) / N * 2 - 1) * S / 0.98); }
  const lift = cells.length ? -0.05 - miny : 0;                  // 形状中心要比树尖高这么多，底边才刚好落在树尖上
  return { N, S, px, hgt, cells, edges, img, lift };
}

export const METALS = {
  gold: { name: '金', c: [0.95, 0.7, 0.28] },
  silver: { name: '银', c: [0.82, 0.85, 0.9] },
  rose: { name: '玫瑰金', c: [0.95, 0.58, 0.48] },
  red: { name: '红', c: [0.8, 0.08, 0.1] },
  snow: { name: '雪白', c: [0.92, 0.95, 1] },
  natural: { name: '原色', c: [1, 1, 1] },
};

// ---------- 挂件 ----------
// 每个点：[x,y,z, nx,ny,nz, r,g,b, 光泽, 种类(13 有光泽的实体 / 3 发光), 大小]
export const DECO_COLORS = {
  red: [0.5, 0.035, 0.05], gold: [0.72, 0.5, 0.18], silver: [0.62, 0.64, 0.68], blue: [0.06, 0.13, 0.4],
  green: [0.03, 0.22, 0.12], white: [0.8, 0.8, 0.77], pink: [0.75, 0.32, 0.42], purple: [0.3, 0.13, 0.42],
  wine: [0.24, 0.02, 0.045], champ: [0.72, 0.56, 0.38], teal: [0.04, 0.3, 0.32], black: [0.045, 0.045, 0.055],
};
export const LIGHT_COLORS = { warm: [1, 0.74, 0.38], white: [0.9, 0.95, 1], red: [1, 0.25, 0.2], green: [0.35, 0.95, 0.4], blue: [0.35, 0.55, 1] };

function sph(out, R, c, r, n, col, gloss, size) {
  for (let i = 0; i < n; i++) { const z = R() * 2 - 1, a = R() * TAU, w = Math.sqrt(1 - z * z), o = [w * Math.cos(a), z, w * Math.sin(a)];
    out.push([c[0] + o[0] * r, c[1] + o[1] * r, c[2] + o[2] * r, ...o, ...col, gloss, 13, size]); }
}
function tube(out, R, path, rad, n, colAt, gloss, size) {   // 沿一条折线的圆管
  const seg = []; let L = 0;
  for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]); seg.push(l); L += l; }
  for (let k = 0; k < n; k++) {
    let s = R() * L, i = 0; while (i < seg.length - 1 && s > seg[i]) { s -= seg[i]; i++; }
    const a = path[i], b = path[i + 1], t = s / seg[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map(v => v / seg[i]);
    const up = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const lu = Math.hypot(...u); u = u.map(v => v / lu);
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const ang = R() * TAU, o = u.map((q, j) => q * Math.cos(ang) + v[j] * Math.sin(ang));
    const p = [a[0] + (b[0] - a[0]) * t + o[0] * rad, a[1] + (b[1] - a[1]) * t + o[1] * rad, a[2] + (b[2] - a[2]) * t + o[2] * rad];
    out.push([...p, ...o, ...colAt(p, ang, (path.slice(0, i).length ? 0 : 0) + i + t), gloss, 13, size]);
  }
}
function arc(cx, cy, r, a0, a1, n, z = 0) { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); } return p; }

function lathe(out, R, prof, n, colAt, gloss, size) {   // 车出来的形状：一圈轮廓 [[半径, 高度], …] 绕竖轴转
  const seg = []; let A = 0; for (let i = 1; i < prof.length; i++) { const dr = prof[i][0] - prof[i - 1][0], dy = prof[i][1] - prof[i - 1][1], a = Math.hypot(dr, dy) * (prof[i][0] + prof[i - 1][0] + 1e-4); seg.push(a); A += a; }
  for (let k = 0; k < n; k++) { let q = R() * A, i = 0; while (i < seg.length - 1 && q > seg[i]) { q -= seg[i]; i++; }
    const t = R(), a = prof[i], b = prof[i + 1], r = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, th = R() * TAU;
    let nr = -dy / l, ny = dr / l; if (nr < 0 || (nr === 0 && ny < 0)) { nr = -nr; ny = -ny; } if (Math.abs(nr) < 0.02) ny = y > prof[prof.length >> 1][1] ? 1 : -1;
    const w = colAt(th, y); out.push([Math.cos(th) * r, y, Math.sin(th) * r, Math.cos(th) * nr, ny, Math.sin(th) * nr, ...w, w.g != null ? w.g : gloss, 13, size]); }
}
const GOLDCAP = [0.78, 0.55, 0.2];
function cap(o, R, y, s, Q) { lathe(o, R, [[0.0125 * s, y - 0.004 * s], [0.0125 * s, y + 0.009 * s], [0.002 * s, y + 0.011 * s]], Math.round(46 * Q), () => GOLDCAP, 0.9, 0.8);   // 球顶的金属帽和小环
  tube(o, R, arc(0, y + 0.017 * s, 0.007 * s, 0, TAU, 10), 0.0016 * s, Math.round(26 * Q), () => GOLDCAP, 0.9, 0.55); }
function cloud(o, key, T, draw, S, R, n, gloss) { for (const q of relief(key, { ...T, size: S }, draw, R, n)) o.push([...q, gloss, 13, 0.85]); return o; }

const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function gingerShape(c) { c.fillStyle = c.strokeStyle = '#a8652f'; ell(c, 0, 0.56, 0.36, 0.36); line(c, [[-0.58, 0.12], [0, 0.1], [0.58, 0.12]], 0.3); line(c, [[-0.02, 0.1], [-0.02, -0.25]], 0.52); line(c, [[-0.1, -0.2], [-0.3, -0.76]], 0.32); line(c, [[0.1, -0.2], [0.3, -0.76]], 0.32);
  c.strokeStyle = '#fffaf0'; c.lineWidth = 0.055; for (const m of [1, -1]) { bezStroke(c, [[0.52 * m, 0.24], [0.44 * m, 0.16, 0.6 * m, 0.1, 0.52 * m, 0.0]]); bezStroke(c, [[0.14 * m, -0.66], [0.22 * m, -0.58, 0.3 * m, -0.72, 0.42 * m, -0.6]]); } bezStroke(c, [[-0.16, 0.46], [-0.06, 0.36, 0.06, 0.36, 0.16, 0.46]]);
  c.fillStyle = '#fffaf0'; ell(c, -0.13, 0.64, 0.045, 0.05); ell(c, 0.13, 0.64, 0.045, 0.05); c.fillStyle = '#c4283a'; ell(c, 0, 0.12, 0.055, 0.055); ell(c, 0, -0.1, 0.055, 0.055); }
function sockShape(c, main) { c.fillStyle = main; bez(c, [[-0.36, 0.6], [-0.3, 0.1, -0.34, -0.14, -0.42, -0.3], [-0.58, -0.62, -0.3, -0.86, 0.0, -0.8], [0.3, -0.76, 0.62, -0.66, 0.7, -0.44], [0.76, -0.18, 0.5, -0.1, 0.36, -0.06], [0.26, 0.0, 0.28, 0.3, 0.3, 0.6]]);
  c.fillStyle = '#e9e2d2'; bez(c, [[0.34, -0.72], [0.7, -0.66, 0.84, -0.34, 0.62, -0.17], [0.42, -0.3, 0.34, -0.5, 0.34, -0.72]]); HOLE(c, () => line(c, [[-0.46, 0.52], [0.4, 0.52]], 0.06)); c.strokeStyle = '#f6f3ec'; line(c, [[-0.36, 0.72], [0.31, 0.72]], 0.3); }

export const DECOS = {
  ball: { name: '亮面球', hang: true, colors: true, make(R, col, s, Q) { const o = []; sph(o, R, [0, -0.01 * s, 0], 0.05 * s, Math.round(400 * Q * s * s), col, 0.95, 0.9); cap(o, R, 0.04 * s, s, Q); return o; } },
  band: { name: '花纹球', hang: true, colors: true, defaultColor: 'wine', make(R, col, s, Q) { const o = [], r = 0.052 * s, n = Math.round(480 * Q * s * s);   // 金色腰线和一圈菱形
    for (let i = 0; i < n; i++) { const z = R() * 2 - 1, a = R() * TAU, w = Math.sqrt(1 - z * z), n3 = [w * Math.cos(a), z, w * Math.sin(a)], f = (a / TAU * 8) % 1;
      const gold = Math.abs(Math.abs(z) - 0.42) < 0.05 || Math.abs(f - 0.5) * 1.5 + Math.abs(z) * 1.5 < 0.34 || Math.abs(Math.abs(z) - 0.7) < 0.02;
      o.push([n3[0] * r, n3[1] * r - 0.01 * s, n3[2] * r, ...n3, ...(gold ? [0.85, 0.62, 0.26] : col), gold ? 0.95 : 0.45, 13, 0.9]); }
    cap(o, R, 0.041 * s, s, Q); return o; } },
  drop: { name: '水滴', hang: true, colors: true, defaultColor: 'champ', make(R, col, s, Q) { const o = [], pf = []; for (let i = 0; i <= 22; i++) { const t = i / 22; pf.push([(0.004 + 0.042 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.55)), 1.25) * (1 - 0.15 * t)) * s, (0.045 - 0.135 * t) * s]); }
    lathe(o, R, pf, Math.round(430 * Q * s * s), th => { const c = Math.cos(th * 8) > 0.35 ? mix3(col, [1, 0.95, 0.85], 0.3) : col; return c; }, 0.95, 0.88); cap(o, R, 0.046 * s, s, Q); return o; } },
  light: { name: '小灯', light: true, make(R, col, s) { return [[0, 0, 0.01, 0, 0, 1, ...col, 0, 3, 6 + 3 * s]]; } },
  bell: { name: '铃铛', hang: true, colors: true, defaultColor: 'gold', make(R, col, s, Q) { const o = [];
    lathe(o, R, [[0.004, 0.045], [0.018, 0.043], [0.027, 0.034], [0.031, 0.018], [0.033, 0.0], [0.037, -0.016], [0.045, -0.028], [0.052, -0.035], [0.051, -0.04], [0.04, -0.038]].map(([r, y]) => [r * s, y * s]), Math.round(420 * Q * s * s), (th, y) => Math.abs(y / s + 0.022) < 0.003 ? col.map(v => v * 0.35) : col, 0.95, 0.88);
    sph(o, R, [0, -0.047 * s, 0], 0.013 * s, Math.round(50 * Q), col.map(v => v * 0.75), 0.9, 0.85); cap(o, R, 0.046 * s, s * 0.8, Q); return o; } },
  bow: { name: '蝴蝶结', flat: true, colors: true, defaultColor: 'red', make(R, col, s, Q) { const o = [], cs = (v, k) => `rgb(${v.map(x => Math.round(Math.pow(Math.min(1, x * k), 1 / 2.2) * 255)).join()})`, key = 'bow' + col.join();
    return cloud(o, key, { style: 'pillow', thick: 0.02, bevel: 0.16, edge: 0.3 }, c => bowShape(c, cs(col, 1), cs(col, 0.55)), 0.078, R, Math.round(760 * Q * s * s), 0.4).map(q => { q[0] *= s; q[1] *= s; q[2] = q[2] * s + 0.01 * s; return q; }); } },
  cane: { name: '拐杖糖', flat: true, make(R, col, s, Q) { const o = [];
    const path = [[0.012 * s, -0.06 * s, 0], [0.012 * s, 0.025 * s, 0], ...arc(-0.008 * s, 0.025 * s, 0.02 * s, 0, Math.PI, 8)];
    tube(o, R, path, 0.0075 * s, Math.round(300 * Q * s), (p, ang) => ((p[1] / s * 70 + ang / TAU * 2 + 10) % 2 < 1 ? [0.8, 0.05, 0.06] : [0.95, 0.95, 0.92]), 0.85, 0.85); return o; } },
  flake: { name: '雪花', hang: true, flat: true, make(R, col, s, Q) { const o = []; const W = [0.92, 0.96, 1];
    for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + k / 6 * TAU, d = [Math.cos(a), Math.sin(a)], L = 0.05 * s;
      tube(o, R, [[0, 0, 0], [d[0] * L, d[1] * L, 0]], 0.0035 * s, Math.round(40 * Q * s), () => W, 0.9, 0.75);
      for (const sgn of [1, -1]) { const b = a + sgn * Math.PI / 3, e = [Math.cos(b), Math.sin(b)];
        tube(o, R, [[d[0] * L * 0.55, d[1] * L * 0.55, 0], [d[0] * L * 0.55 + e[0] * L * 0.3, d[1] * L * 0.55 + e[1] * L * 0.3, 0]], 0.003 * s, Math.round(12 * Q * s), () => W, 0.9, 0.75); } }
    return o; } },
  star: { name: '小星星', hang: true, flat: true, colors: true, defaultColor: 'gold', make(R, col, s, Q) {
    return topperPoints('star', R, Math.round(520 * Q * s * s)).map(p => [p[0] * 0.34 * s, p[1] * 0.34 * s, p[2] * 0.34 * s, p[3], p[4], p[5], ...col, 0.95, 13, 0.82]); } },
  cone: { name: '松果', hang: true, make(R, col, s, Q) { const o = [], B1 = [0.2, 0.1, 0.045], B2 = [0.42, 0.25, 0.12];
    for (let k = 0; k < 62; k++) { const t = k / 62, a = k * 2.39996, rr = 0.036 * Math.pow(Math.sin(Math.PI * (0.12 + 0.86 * t)), 0.8) * s, y = (-0.045 + 0.1 * t) * s, c = [Math.cos(a) * rr, y, Math.sin(a) * rr];
      for (let i = 0, n = Math.round(13 * Q * s * s) + 2; i < n; i++) { const u = R(), v = (R() - 0.5) * (1 - u * 0.5), L = 0.02 * s, x = u * L, w = v * 0.02 * s, up = -0.35 * x;   // 一片片张开的鳞
        o.push([c[0] + Math.cos(a) * x - Math.sin(a) * w, c[1] + up, c[2] + Math.sin(a) * x + Math.cos(a) * w, Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6, ...(u > 0.7 ? (R() < 0.35 ? [0.8, 0.82, 0.85] : B2) : B1), 0.15, 13, 0.85]); } }
    return o; } },
  icicle: { name: '冰凌', hang: true, make(R, col, s, Q) { const o = [], pf = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pf.push([(0.012 * (1 - t) + 0.0025 * Math.abs(Math.sin(t * 16)) * (1 - t) + 0.0008) * s, (0.05 - 0.16 * t) * s]); }
    lathe(o, R, pf, Math.round(230 * Q * s * s), () => [0.62, 0.78, 0.9], 1, 0.8); return o; } },
  ginger: { name: '姜饼人', hang: true, flat: true, make(R, col, s, Q) { const o = [];
    return cloud(o, 'ginger', { style: 'pillow', thick: 0.012, bevel: 0.1, edge: 0.25 }, gingerShape, 0.068, R, Math.round(820 * Q * s * s), 0.15).map(q => { q[0] *= s; q[1] *= s; q[2] *= s; return q; }); } },
  sock: { name: '圣诞袜', hang: true, flat: true, colors: true, defaultColor: 'red', make(R, col, s, Q) { const o = [], cs = `rgb(${col.map(x => Math.round(Math.pow(Math.min(1, x), 1 / 2.2) * 255)).join()})`;
    return cloud(o, 'sock' + cs, { style: 'pillow', thick: 0.02, bevel: 0.26, edge: 0.25 }, c => sockShape(c, cs), 0.068, R, Math.round(760 * Q * s * s), 0.15).map(q => { q[0] *= s; q[1] *= s; q[2] *= s; return q; }); } },
  gift: { name: '小礼盒', hang: true, colors: true, defaultColor: 'blue', make(R, col, s, Q) { const o = [], h = 0.028 * s, rib = DECO_COLORS.gold;
    for (let i = 0, n = Math.round(420 * Q * s * s); i < n; i++) {
      const f = (R() * 6) | 0, ax = f >> 1, sg = f & 1 ? 1 : -1, u = (R() * 2 - 1) * h, v = (R() * 2 - 1) * h;
      const p = [0, 0, 0], nn = [0, 0, 0]; p[ax] = sg * h; nn[ax] = sg; const o1 = (ax + 1) % 3, o2 = (ax + 2) % 3; p[o1] = u; p[o2] = v;
      const onRib = (o1 !== 1 && Math.abs(p[o1]) < h * 0.22) || (o2 !== 1 && Math.abs(p[o2]) < h * 0.22) || (ax === 1 && (Math.abs(p[0]) < h * 0.22 || Math.abs(p[2]) < h * 0.22));
      o.push([p[0], p[1] - 0.01 * s, p[2], ...nn, ...(onRib ? rib : col), onRib ? 0.85 : 0.35, 13, 0.9]); }
    for (const side of [1, -1]) sph(o, R, [side * 0.01 * s, h + 0.002 * s - 0.01 * s, 0], 0.009 * s, Math.round(24 * Q), rib, 0.8, 0.85);
    return o; } },
  mine: { name: '我的图片', hang: true, flat: true, make(R, col, s, Q) { const o = [], M = MINE.decoModel; if (!M) return o;
    const S = 0.09 * s, n = Math.min(M.n, Math.round(1500 * Q * s * s)), put = (i, side) => { const j = i * 3, a = 0.45 + 1.1 * M.ao[i];
      o.push([M.pos[j] * S, M.pos[j + 1] * S, side * (M.pos[j + 2] - M.minz) * S, M.nor[j], M.nor[j + 1], side * M.nor[j + 2], M.col[j] * a, M.col[j + 1] * a, M.col[j + 2] * a, 0.3, 13, 0.72]); };
    for (let i = 0; i < n; i++) put(i, 1); for (let i = 0; i < n * 0.4; i++) put(i, -1);   // 背面也有，转过去不会看穿
    return o; } },
  berry: { name: '红果', make(R, col, s, Q) { const o = [];
    for (let b = 0, nb = 3 + ((R() * 3) | 0); b < nb; b++) sph(o, R, [(R() - 0.5) * 0.04 * s, (R() - 0.5) * 0.03 * s, (R() - 0.5) * 0.02 * s], (0.012 + R() * 0.006) * s, Math.round(40 * Q * s), R() < 0.7 ? [0.72, 0.05, 0.06] : [0.85, 0.12, 0.07], 0.75, 0.85);
    return o; } },
};

// ---------- 绕树的彩带、珠链、灯串 ----------
export const GARLANDS = { none: { name: '不要' }, beads: { name: '珠链' }, ribbon: { name: '丝带' }, lights: { name: '灯串' } };
// g 是树的几何；返回 [x,y,z, 种类, r,g,b, 光泽, nx,ny,nz, 大小, 高度u]
export function garlandPoints(g, type, col, turns, R, Q, small) {
  const o = []; if (!type || type === 'none') return o;
  const at = t => { if (g.path) return g.path(t, turns); if (g.form !== 'cone') { const v = 0.05 + 0.88 * t, th = g.turns ? (v * g.turns - g.off) * TAU : t * turns * TAU, u = g.map(v), r = g.envAt(u, th) * 1.02 + 0.015, q = g.warp([Math.cos(th) * r, g.YB + u * g.H - (g.band ? g.band(u) * 0.5 : 0) + (g.turns ? 0.012 : 0.03) * Math.sin(th * 5), Math.sin(th) * r]); return [...q, th, u]; }   // 螺旋、光带：顺着树自己的那一圈绕
    const u = 0.05 + 0.86 * t, th = t * turns * TAU, r = g.envAt(u, th) * 1.02 + 0.015, y = g.YB + u * g.H + 0.035 * Math.sin(th * 5);   // 每圈有几处轻轻垂下
    return [Math.cos(th) * r + g.leanX * u, y, Math.sin(th) * r + g.leanZ * u, th, u]; };
  const N = 1400, P = []; let L = 0; for (let i = 0; i <= N; i++) { const q = at(i / N); if (i) L += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1], q[2] - P[i - 1][2]); q.push(L); P.push(q); }
  let j = 0; const seek = l => { while (j < N - 1 && P[j + 1][5] < l) j++; const a = P[j], b = P[j + 1], k = (l - a[5]) / (b[5] - a[5] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k, a[4] + (b[4] - a[4]) * k, k]; };
  const sz = small ? 1.3 : 0.95;
  if (type === 'beads') for (let l = 0, i = 0; l < L; l += 0.046, i++) { const c = seek(l), big = i % 8 === 0, r = big ? 0.026 : 0.0155, cc = big ? mix3(col, [1, 0.95, 0.85], 0.25) : col;
    for (let k = 0, n = Math.round((big ? 60 : 24) * (0.4 + 0.6 * Q)); k < n; k++) { const z = R() * 2 - 1, a = R() * TAU, w = Math.sqrt(1 - z * z), n3 = [w * Math.cos(a), z, w * Math.sin(a)]; o.push([c[0] + n3[0] * r, c[1] + n3[1] * r, c[2] + n3[2] * r, 13, ...cc, 0.95, ...n3, sz, c[4]]); } }
  if (type === 'ribbon') { const n = Math.round(L * 620 * (0.35 + 0.65 * Q)); for (let i = 0; i < n; i++) { const l = (i + R()) / n * L, c = seek(l), v = (R() - 0.5), tw = 0.5 * Math.sin(l * 2.3) + 0.35 * Math.sin(l * 5.1), W = 0.075;   // 缎带：轻轻扭着，所以有明有暗
      const e = Math.abs(v) > 0.42, ca = Math.cos(c[3]), sa = Math.sin(c[3]); o.push([c[0] + ca * v * W * Math.sin(tw), c[1] + v * W * Math.cos(tw), c[2] + sa * v * W * Math.sin(tw), 13, ...(e ? mix3(col, [0.9, 0.7, 0.35], 0.75) : col), e ? 0.9 : 0.6, ca * Math.cos(tw), -Math.sin(tw) + v * 0.5, sa * Math.cos(tw), sz * 1.15, c[4]]); } }
  if (type === 'lights') { for (let l = 0; l < L; l += 0.13) { const c = seek(l); o.push([c[0], c[1] - 0.012, c[2], 3, 0, 0, 0, 1, 0, 0, 1, 7 + 2 * R(), c[4]]); } j = 0; const n = Math.round(L * 60); for (let i = 0; i < n; i++) { const c = seek((i + 0.5) / n * L); o.push([c[0], c[1], c[2], 13, 0.02, 0.05, 0.03, 0.1, Math.cos(c[3]), 0.2, Math.sin(c[3]), 0.7, c[4]]); } }
  return o;
}
// ---------- 树底 ----------
export const BASES = { none: { name: '不要' }, bucket: { name: '木桶' }, gifts: { name: '礼物堆' } };
export function basePoints(g, type, R, Q, small) {
  const o = []; if (!type || type === 'none') return o;
  const y0 = g.YB - 0.62, push = (p, c, gl, n, s) => o.push([p[0], p[1], p[2], 13, ...c, gl, ...n, s, 0]), k = small ? 1.35 : 1, step = 0.0135 * k, ps = 2.1 * k;
  for (let i = 0, n = Math.round(900 * k); i < n; i++) { const a = R() * TAU, r = 0.075; push([Math.cos(a) * r, y0 + R() * 0.5, Math.sin(a) * r], [0.13, 0.075, 0.04], 0.05, [Math.cos(a), 0, Math.sin(a)], 2); }   // 树干
  if (type === 'bucket') { const H = 0.42, r0 = 0.24, r1 = 0.31;
    for (let y = 0; y < H; y += step) { const t = y / H, r = r0 + (r1 - r0) * t, m = Math.round(TAU * r / step); for (let i = 0; i < m; i++) { const a = (i + R() * 0.7) / m * TAU, pl = Math.floor(a / TAU * 18), f = (a / TAU * 18) % 1, hoop = Math.abs(t - 0.2) < 0.055 || Math.abs(t - 0.8) < 0.055;
        const wood = 0.75 + 0.35 * ((Math.sin(pl * 12.9) * 43758.5) % 1), c = hoop ? [0.2, 0.17, 0.13] : f < 0.07 ? [0.05, 0.03, 0.015] : [0.34 * wood, 0.19 * wood, 0.09 * wood]; push([Math.cos(a) * (r + (hoop ? 0.006 : 0)), y0 + y, Math.sin(a) * (r + (hoop ? 0.006 : 0))], c, hoop ? 0.7 : 0.12, [Math.cos(a), -0.1, Math.sin(a)], ps); } }
    for (let i = 0, n = Math.round(2600 / k); i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * r1 * 0.97; push([Math.cos(a) * r, y0 + H - 0.03 + 0.03 * R(), Math.sin(a) * r], [0.12, 0.08, 0.05], 0.05, [0, 1, 0], ps); } }
  if (type === 'gifts') { const W = g.w * 0.62, C = DECO_COLORS, set = [[0, W * 0.72, 0.25, 0.2, C.red, C.gold], [1.15, W * 0.86, 0.2, 0.26, C.green, C.champ], [2.2, W * 0.7, 0.27, 0.17, C.champ, C.wine], [3.2, W * 0.88, 0.21, 0.22, C.blue, C.silver], [4.2, W * 0.74, 0.25, 0.15, C.white, C.red], [5.25, W * 0.84, 0.19, 0.24, C.wine, C.gold], [0.6, W * 0.38, 0.2, 0.3, C.silver, C.blue], [3.7, W * 0.36, 0.2, 0.32, C.red, C.white]];
    for (const [a, d, hw0, h, c1, c2] of set) { const cx = Math.cos(a) * d, cz = Math.sin(a) * d, ry = a * 1.7 + R(), ca = Math.cos(ry), sa = Math.sin(ry), hw = hw0 * 0.82, hd = hw * (0.8 + 0.3 * R());
      const face = (nx, ny, nz, A, B, pos) => { for (let u = -A; u <= A; u += step) for (let v = -B; v <= B; v += step) { const q = pos(u, v), rib = ny ? Math.abs(u) < 0.032 || Math.abs(v) < 0.032 : Math.abs(u) < 0.032, X = cx + q[0] * ca - q[2] * sa, Z = cz + q[0] * sa + q[2] * ca; push([X, y0 + q[1], Z], rib ? c2 : c1, rib ? 0.75 : 0.25, [nx * ca - nz * sa, ny, nx * sa + nz * ca], ps); } };
      for (const m of [1, -1]) { face(0, 0, m, hw, h / 2, (u, v) => [u, h / 2 + v, m * hd]); face(m, 0, 0, hd, h / 2, (u, v) => [m * hw, h / 2 + v, u]); }
      face(0, 1, 0, hw, hd, (u, v) => [u, h, v]);
      for (const m of [1, -1]) for (let i = 0, n = Math.round(330 / k); i < n; i++) { const t = R() * TAU, b = R() * TAU, rx = 0.05, rz = 0.028, px = m * 0.05 + Math.cos(t) * rx, py = h + 0.03 + Math.sin(t) * 0.028, n3 = [Math.cos(t) * Math.cos(b), Math.sin(t) * Math.cos(b), Math.sin(b)]; const qx = px + n3[0] * 0.01, qz = Math.sin(b) * rz; push([cx + qx * ca - qz * sa, y0 + py + n3[1] * 0.01, cz + qx * sa + qz * ca], c2, 0.75, [n3[0] * ca - n3[2] * sa, n3[1], n3[0] * sa + n3[2] * ca], ps * 0.8); } } }
  return o;
}
