// 树的骨架：不同的树形在这里定。返回的几何告诉引擎每个高度 u（0 树脚，1 树尖）有多宽、枝条聚在哪儿、整棵树怎么弯。
// 滑块（高矮、胖瘦……）对每一种都有效。
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), frac = x => x - Math.floor(x);
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const TIERS = [[0, 0.36, 1, 0.3], [0.36, 0.69, 0.8, 0.2], [0.69, 1, 0.58, 0]];   // 三层：[底, 顶, 底宽, 顶宽]
const BALLS = [[0.235, 0.185], [0.59, 0.14], [0.865, 0.1]];                         // 三球：[球心高度, 半径]，都按树高算
const ballAt = u => { let b = BALLS[0], d = 9; for (const q of BALLS) { const e = Math.abs(u - q[0]) - q[1]; if (e < d) { d = e; b = q; } } return b; };

// 对某种树形不起作用的滑块，界面上收起来
export const IDLE = { tier3: ['tiers'], balls: ['curve', 'tiers'], heart: ['droop', 'tiers'], ribbon: ['droop'], strings: ['tiers'], twin: ['droop', 'tiers'], galaxy: ['droop', 'tiers'] };

// 能调圈数的树形：[最少, 最多, 平常]
export const TURNS = { spiral: [2, 9, 4.6], ribbon: [2, 10, 5.6], twin: [1.5, 7, 3], galaxy: [0.5, 4, 1.55], strings: [0, 2, 0.25] };
const turnsOf = s => s.turns ?? TURNS[s.form][2], squeeze = s => Math.min(1, Math.pow(TURNS[s.form][2] / turnsOf(s), 0.85));   // 圈数多了，带子跟着窄一点，不糊成一片
// 随性：粒子离开带子多远。0 是整整齐齐，越大越松散，偶尔有几颗飘得远
const loosen = (p, x, w, k = 1) => { if (w > 0) { const a = w * k * (0.05 + 0.34 * Math.pow(hash(x, 61), 4)); p[0] += bell(x, 71) * a; p[1] += bell(x, 81) * a; p[2] += bell(x, 91) * a; } return p; };

export function geometry(cfg) {
  const s = cfg.shape, form = s.form || 'cone', H = s.h, YB = -H / 2 - 0.05;
  let sd = (cfg.seed || 5) * 7919 + 13; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const wildK = s.wild * 2, nT = 9;
  const leanX = (R() - 0.5) * 0.14 * s.wild, leanZ = (R() - 0.5) * 0.14 * s.wild;
  const ph = R();
  const prof = f => f < 0.8 ? f : 0.8 * Math.pow(1 - (f - 0.8) / 0.2, 2);   // 每一层往上收，到层底再平滑地放开，不留硬边
  const tierCut = u => { if (s.tiers <= 0) return 1; const f = (u * nT + ph) % 1; return 1 - s.tiers * 0.24 * prof(f); };
  let P = u => Math.pow(Math.max(0, 1 - u), s.curve);
  const wob = th => (0.09 * Math.sin(th * 3 + 1.3) + 0.06 * Math.sin(th * 5 + 4.1)) * wildK;
  const g = { form, H, YB, R, wob, leanX, leanZ, wildK, nT, ph, w: s.w, map: u => u, mapB: u => u, snap: u => u, shade: () => 1, droop: s.droop, show: 1, skin: 1, trunk: 1, core: 0 };
  let warp = null, table = false, tight = false;

  if (form === 'tier3') {
    P = u => { const q = u < TIERS[0][1] ? TIERS[0] : u < TIERS[1][1] ? TIERS[1] : TIERS[2], f = clamp((u - q[0]) / (q[1] - q[0]), 0, 1); return q[2] + (q[3] - q[2]) * Math.pow(f, 0.55 + s.curve * 0.5); };
    g.shade = u => { const q = u < TIERS[0][1] ? TIERS[0] : u < TIERS[1][1] ? TIERS[1] : TIERS[2]; return q === TIERS[2] ? 1 : 1 - 0.85 * sm(0.4, 0.95, (u - q[0]) / (q[1] - q[0])); };   // 上一层的裙边下面是暗的
  } else if (form === 'balls') {
    P = u => { const [c, r] = ballAt(u), v = (u - c) / r; return Math.abs(v) >= 1 ? 0.012 : Math.sqrt(1 - v * v) * r * 3.5 / 1.1; };
    g.shade = u => { const [c, r] = ballAt(u); return 0.35 + 0.65 * sm(-1, 0.1, (u - c) / r); };
    g.snap = u => { const [c, r] = ballAt(u); return clamp(u, c - r * 0.93, c + r * 0.93); };
    table = tight = true; g.droop = s.droop * 0.25; g.skin = 2.4; g.core = 1;
  } else if (form === 'spiral') {
    const n = g.turns = turnsOf(s), fill = 0.5; g.off = fill / 2;
    g.snap = (u, th) => { const k = 1 - sm(0.84, 0.95, u), f = frac(u * n - th / TAU); return Math.max(0.012, u - f * (1 - fill) * k / n); };
    g.shade = (u, th) => { const f = frac(u * n - th / TAU) / fill; return f > 1 ? 1 : 0.45 + 0.55 * sm(0, 0.5, f); };
    g.skin = 1.6; g.core = 1; g.droop = s.droop * 0.35; g.short = 0.55;
  } else if (form === 'ribbon') {
    const n = g.turns = turnsOf(s), sq = squeeze(s); g.off = 0; g.band = u => 0.25 * sq * (1 - 0.62 * u) * (0.5 + 0.5 * s.full);
    g.snap = (u, th) => clamp((Math.round(u * n - th / TAU) + th / TAU) / n, 0.01, 0.985);
    g.rib = (x, v, q, e) => { const u = 1 - Math.sqrt(1 - x * 0.9995), th = u * n * TAU, far = e < 0.07 ? (q - 0.5) * 0.5 : 0, b = g.band(u), r = g.env(u) * (0.97 + (q - 0.5) * 0.05 + far * 0.35) + 0.012;   // 一条带子绕上去，边上飘着一点散的
      return loosen([Math.cos(th) * r, YB + u * H + (v - 0.5) * b * (e < 0.07 ? 1.9 : 1) + 0.02 * Math.sin(th * 4), Math.sin(th) * r, u, Math.abs(v - 0.5) * 2], x, s.wild); };
    g.trunk = 0;
  } else if (form === 'sparse') {
    const n = 8; g.snap = u => { const k = 1 - sm(0.86, 0.93, u), i = Math.floor(u * n), f = u * n - i; return u + ((i + 0.12 + f * 0.13) / n - u) * k; };
    g.show = 0.3; g.skin = 0; g.core = 1; g.fatTrunk = 1.15;
  } else if (form === 'bend') {
    const N = 80, A = 1.2 + 1.5 * s.droop, D = H * 1.3 / N, S = [[0, 0, 0]], ang = k => A * Math.pow(sm(0.36, 0.98, k), 1.1) - 0.2 * Math.sin(Math.PI * clamp(k / 0.7, 0, 1));
    for (let i = 1; i <= N; i++) { const a = ang((i - 0.5) / N), q = S[i - 1]; S.push([q[0] + Math.sin(a) * D, q[1] + Math.cos(a) * D, 0]); }
    const mid = S[N][0] * 0.3;
    warp = p => { const k = (p[1] - YB) / H; if (k <= 0) { p[0] -= mid; return; } const t = Math.min(k, 1) * N, i = Math.min(N - 1, t | 0), f = t - i, a = ang(Math.min(k, 1)), q = S[i], z = S[i + 1], x = p[0], more = Math.max(0, k - 1) * H;
      p[0] = q[0] + (z[0] - q[0]) * f + x * Math.cos(a) + Math.sin(a) * more - mid; p[1] = YB + q[1] + (z[1] - q[1]) * f - x * Math.sin(a) + Math.cos(a) * more; };
    g.tipDir = [Math.sin(ang(1)), Math.cos(ang(1))];
  }

  if (PLACED[form]) { Object.assign(g, PLACED[form](s, H, YB)); g.trunk = 0; g.placed = 1; }

  g.env = form === 'balls' || form === 'heart' || form === 'tier3' ? u => s.w * P(u) : u => s.w * P(u) * tierCut(u);
  g.envAt = tight ? (u, th) => g.env(u) * (0.97 + wob(th) * 0.25) : (u, th) => g.env(u) * (0.9 + wob(th) * (1 - u));
  if (table) {   // 点和挂件原本按圆锥撒，这里换算成按这种树形的表面撒，不会一头挤一头空
    const N = 256, make = (cdf, wt) => { const c = [0]; for (let i = 0; i < N; i++) c.push(c[i] + wt((i + 0.5) / N)); const T = c[N], out = new Float32Array(N + 1); let j = 0;
      for (let i = 0; i <= N; i++) { const v = cdf(i / N) * T; while (j < N - 1 && c[j + 1] < v) j++; out[i] = (j + (v - c[j]) / (c[j + 1] - c[j] || 1)) / N; } return u => { const t = clamp(u, 0, 1) * N, i = Math.min(N - 1, t | 0); return out[i] + (out[i + 1] - out[i]) * (t - i); }; };
    const curve = u => { const e = g.env(u), d = (g.env(Math.min(1, u + 0.01)) - g.env(Math.max(0, u - 0.01))) / 0.02 / H; return e < s.w * 0.02 ? 1e-5 : e * Math.min(2.5, Math.hypot(1, d)); };
    g.map = make(u => 1 - (1 - u) * (1 - u), curve); g.mapB = make(u => u, u => g.env(u) < s.w * 0.02 ? 1e-5 : 0.25 + g.env(u));
  }
  // 弯、歪：把摆在直树上的点挪到真正的位置
  g.warp = p => { const k = (p[1] - YB) / H; if (warp) warp(p); p[0] += leanX * k; p[2] += leanZ * k; return p; };
  g.bent = !!warp; g.at = g.hang ? (d, th) => g.warp(g.hang(d, th)) : (d, th, extra = 0) => { const u = g.snap(g.map(d), th), r = g.envAt(u, th) + extra; return g.warp([Math.cos(th) * r, YB + u * H - (g.band ? g.band(u) * 0.3 : 0), Math.sin(th) * r]); };
  g.tip = g.tip0 ? g.tip0.slice() : g.warp([0, YB + H * (form === 'bend' ? 0.93 : 1) - 0.01, 0]); if (form === 'bend') g.tip[1] -= 0.05;
  if (form !== 'cone') { let a = 9, b = -9, w = 0; for (let i = 0; i <= 40; i++) for (let j = 0; j < 16; j++) { const u = i / 40, th = j / 16 * TAU, r = g.env(u), p = g.warp([Math.cos(th) * r, YB + u * H, Math.sin(th) * r]); a = Math.min(a, p[1]); b = Math.max(b, p[1]); w = Math.max(w, Math.hypot(p[0], p[2])); } g.box = [a, b, w]; }
  if (g.placed) { let a = 9, b = -9, w = 0, r = 1; const q = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const p = g.rib(q(), q(), q(), 0.5); a = Math.min(a, p[1]); b = Math.max(b, p[1]); w = Math.max(w, Math.hypot(p[0], p[2])); } g.box = [a, b, w]; }
  return g;
}

// 不长枝条的树：每颗粒子直接摆位置。rib(四个 0~1 的随机数) → [x, y, z, 高度u, 明暗0~1, 方向, 颜色(可选)]
// hang：挂件挂在哪儿；path：珠链、丝带、灯串怎么走
const hash = (x, k) => frac(Math.sin(x * 127.1 + k * 311.7) * 43758.5453), bell = (x, k) => (hash(x, k) + hash(x, k + 1) + hash(x, k + 2) - 1.5) / 1.5;
const GOLD = [0.62, 0.4, 0.13], PALE = [0.62, 0.6, 0.52];
let HR = null;   // 立体心形的表面，只算一次
const PLACED = {
  // 爱心：一颗真正鼓起来的立体的心（不是平面图形拉厚），表面长满一簇簇针叶。它不转，只发光
  heart(s, H, YB) {
    const NT = 72, NP = 128, depth = 0.5 + 0.35 * s.curve, sx = s.w * 0.86, sy = H * 0.39, sz = s.w * depth, R = HR || new Float32Array((NT + 1) * NP), cy = YB + sy * 1.24;
    // 经典的立体心形曲面 (x²+y²+z²-1)³ = (x²+0.06z²)y³：从中心往每个方向量到表面有多远
    if (!HR) for (let i = 0; i <= NT; i++) for (let j = 0; j < NP; j++) { const el = (i / NT - 0.5) * Math.PI, az = j / NP * TAU, y = Math.sin(el), c = Math.cos(el), x = c * Math.cos(az), z = c * Math.sin(az), b = 2.6 * (x * x + 0.02 * z * z) * y * y * y; let lo = 0.2, hi = 2.2; for (let k = 0; k < 26; k++) { const r = (lo + hi) / 2; Math.pow(r * r - 1, 3) - b * Math.pow(r, 5) > 0 ? hi = r : lo = r; } R[i * NP + j] = lo; }
    HR = R;
    const rad = (el, az) => { const a = clamp((el / Math.PI + 0.5) * NT, 0, NT - 1e-4), b = frac(az / TAU) * NP, i = a | 0, j = b | 0, f = a - i, g = b - j, k = (j + 1) % NP; return (R[i * NP + j] * (1 - g) + R[i * NP + k] * g) * (1 - f) + (R[(i + 1) * NP + j] * (1 - g) + R[(i + 1) * NP + k] * g) * f; };
    const at = (el, az, m = 1) => { const r = rad(el, az), y0 = Math.sin(el) * r, dn = clamp(-y0, 0, 1), h = m * (y0 < 0 ? rad(0, az) * Math.pow(1 - Math.pow(dn, 1.3), 0.9) : Math.cos(el) * r); return [Math.cos(az) * h * sx, cy + y0 * m * sy * (1 + 0.24 * dn), Math.sin(az) * h * sz]; };   // 下半边顺着收到一个尖
    const nor = (el, az) => { const e = 0.03, a = at(el - e, az), b = at(el + e, az), c = at(el, az - e), d = at(el, az + e), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], p = at(el, az), l = Math.hypot(...n) || 1, sg = n[0] * p[0] + n[1] * (p[1] - cy) + n[2] * p[2] < 0 ? -1 : 1; return n.map(q => q * sg / l); };
    // 按面积均匀撒：先算出每一小格有多大
    const cdf = new Float32Array(NT * NP + 1); for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const e = (k, l) => at((k / NT - 0.5) * Math.PI, l / NP * TAU), a = e(i, j), b = e(i + 1, j), c = e(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; cdf[i * NP + j + 1] = cdf[i * NP + j] + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }
    const T = cdf[NT * NP], spot = (x, p, q) => { let lo = 0, hi = NT * NP; const t = x * T; while (hi - lo > 1) { const m = (lo + hi) >> 1; cdf[m] <= t ? lo = m : hi = m; } return [((Math.floor(lo / NP) + p) / NT - 0.5) * Math.PI, (lo % NP + q) / NP * TAU]; };
    const NN = []; const nAt = (el, az) => { const i = clamp(((el / Math.PI + 0.5) * NT) | 0, 0, NT - 1), j = (frac(az / TAU) * NP) | 0, k = i * NP + j; return NN[k] || (NN[k] = nor(((i + 0.5) / NT - 0.5) * Math.PI, (j + 0.5) / NP * TAU)); };
    const M = 1900, len = 0.08 + 0.04 * s.full, tuft = []; for (let i = 0; i < M; i++) { const [el, az] = spot((i + hash(i, 1)) / M, hash(i, 2), hash(i, 3)), n = nor(el, az), d = [n[0] + (hash(i, 4) - 0.5) * 0.9, n[1] * 0.8 - 0.25 + (hash(i, 5) - 0.5) * 0.7, n[2] + (hash(i, 6) - 0.5) * 0.9], l = Math.hypot(...d); tuft.push([at(el, az, 0.95), d.map(q => q / l), n, len * (0.6 + 0.8 * hash(i, 7))]); }
    const U = y => clamp((y - (cy - sy * 1.24)) / (sy * 2.55), 0, 1), lowEl = -Math.PI / 2 + 0.02, tip = at(lowEl, 0);
    const front = th => Math.sin(th) < -0.1 ? -th : th;   // 不转了，挂饰都挂在看得见的这一面
    return {
      still: 1, flip: 1, face: front, tip0: [0, tip[1] - 0.1, 0], top0: [0, at(Math.PI / 2 - 0.02, 0)[1] + 0.1, 0],
      rib(x, v, q, e) { let p, n, a;
        if (e < 0.6) { const t = tuft[Math.floor(hash(x, 11) * M) % M], k = Math.pow(v, 0.8), w = 0.012 + 0.028 * k; n = t[2]; p = [t[0][0] + t[1][0] * t[3] * k + bell(q, 12) * w, t[0][1] + t[1][1] * t[3] * k + bell(q, 15) * w, t[0][2] + t[1][2] * t[3] * k + bell(q, 18) * w]; a = 0.4 + 0.6 * k; }
        else { const [el, az] = spot(x, v, q), m = 0.9 + 0.1 * hash(q, 21); n = nAt(el, az); p = at(el, az, m); a = (m - 0.9) * 6 + 0.35; }
        p.push(U(p[1]), a, Math.atan2(p[2], p[0]), null); p[9] = n; return loosen(p, x, s.wild * 0.8); },
      hang(d, th) { const v = 1 - (1 - d) * (1 - d), el = Math.asin(clamp(-0.5 + 1.34 * v, -0.95, 0.9)); return at(el, front(th), 1.0); },
      clear(c, r) { const az = Math.atan2(c[2] / sz, c[0] / sx); let lo = -1.5, hi = 0.9; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; at(m, az)[1] < c[1] ? lo = m : hi = m; } const q = at(lo, az), m = Math.hypot(q[0], q[2]) + r, k = Math.hypot(c[0], c[2]) || 1; return k < m ? [c[0] * m / k, c[1], c[2] * m / k] : c; },   // 别让球陷进心里
      path(t, turns) { const th = t * turns * TAU, p = at(-1.05 + 1.95 * t + 0.03 * Math.sin(th * 4), th, 1.03); return [p[0], p[1], p[2], th, U(p[1])]; } };
  },
  // 灯串塔：一根根细灯串从树尖拉到地上，整个微微拧着
  strings(s, H, YB) {
    const n = 2 * Math.round(11 * s.full), twist = turnsOf(s) * TAU, ex = 1.18 * s.curve / 0.95, rad = u => (s.w * Math.pow(1 - u, ex) + 0.012) * (1 - 0.24 * s.droop * Math.sin(Math.PI * u));
    const P = (u, k, a, t) => { const th = k / n * TAU + twist * u, r = rad(u); return [Math.cos(th) * r + Math.cos(a) * t, YB + u * H + Math.sin(a) * t, Math.sin(th) * r + Math.cos(a + 1.3) * t, u, 0.85, th]; };
    return {
      rib(x, v, q, e) {
        if (e < 0.14) { const th = v * TAU, a = q * TAU, t = 0.045 * Math.sqrt(hash(x, 3)), r = s.w; return [Math.cos(th) * (r + Math.cos(a) * t), YB + 0.03 + Math.sin(a) * t, Math.sin(th) * (r + Math.cos(a) * t), 0.01, 0.6 + 0.4 * Math.sin(a), th, hash(v, 1) < 0.2 ? GOLD : null]; }   // 地上那一圈
        const u = 1 - Math.pow(1 - x, 0.72), k = Math.floor(v * n), p = P(u, k, q * TAU, hash(q, 3) < 0.05 ? 0.1 * hash(q, 6) : 0.021 * Math.sqrt(hash(q, 5))); if (k % 2) p[6] = GOLD; return loosen(p, x, s.wild, 0.7); },
      hang(d, th) { const u = 0.04 + d * 0.86; return P(u, Math.round((th - twist * u) / TAU * n), 0, 0).slice(0, 3); },
      path(t, turns) { const u = 0.05 + 0.87 * t, th = t * turns * TAU, r = rad(u) + 0.02; return [Math.cos(th) * r, YB + u * H + 0.03 * Math.sin(th * 5), Math.sin(th) * r, th, u]; } };
  },
  // 双带树：一绿一金两条一样宽、一样多的光带，同一个方向绕、错开半圈，所以从哪边看都是等距的一绿一金
  twin(s, H, YB) {
    const n = turnsOf(s), sq = squeeze(s), ex = s.curve, sm2 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const band = u => 0.21 * sq * (1 - 0.58 * u) * (0.5 + 0.5 * s.full) * (0.12 + 0.88 * sm2(0, 0.075, u)), rad = u => s.w * Math.pow(1 - u, ex) + 0.015;   // 最下面收成一个尖尾巴
    const P = (u, k, v, dr) => { const th = u * n * TAU + k * Math.PI, r = rad(u) + dr; return [Math.cos(th) * r, YB + u * H + v * band(u), Math.sin(th) * r, u, 0, th]; };
    return {
      rib(x, v, q, e) { let u = 1 - Math.sqrt(1 - x * 0.9995); if (u < 0.075 && hash(x, 7) > 0.3 + 0.7 * sm2(0, 0.075, u)) u = 1 - Math.sqrt(1 - hash(x, 8) * 0.9);
        const k = hash(x, 41) < 0.5 ? 1 : 0, far = hash(x, 1) < 0.06, p = P(u, k, (v - 0.5) * (far ? 2 : 1), (q - 0.5) * 0.04 + (far ? bell(x, 5) * 0.12 : 0)); p[4] = 0.72 + 0.28 * Math.abs(v - 0.5) * 2; if (k) { p[6] = GOLD; p[7] = 1; } else p[8] = 1.3; return loosen(p, x, s.wild); },
      hang(d, th) { const k = frac(d * 37.7) < 0.5 ? 1 : 0, a = (th - k * Math.PI) / TAU, u = clamp((Math.round(d * n - a) + a) / n, 0.07, 0.95); return P(u, k, -0.3, 0.01).slice(0, 3); },
      path(t) { const up = t < 0.5, u = 0.06 + 0.9 * (up ? t * 2 : 2 - t * 2), p = P(u, up ? 0 : 1, -0.5, 0.012); return [p[0], p[1], p[2], p[5], u]; } };   // 珠链沿着两条带子的下边走
  },
  // 星河树：三条旋臂从地上的星盘卷上去，越往上越细
  galaxy(s, H, YB) {
    const n = 3, twist = TAU * turnsOf(s), ex = 1.7 * s.curve / 0.8, up = t => Math.pow(t, 1.65);
    const P = (t, k, da, dr, dy) => { const r = Math.max(0.01, s.w * 1.5 * Math.pow(1 - t, ex) + dr), th = k / n * TAU + t * twist + da; return [Math.cos(th) * r, YB + H * up(t) + dy, Math.sin(th) * r, up(t), 0, th]; };
    return {
      rib(x, v, q, e) { const t = 1 - Math.pow(1 - x, 0.6), k = Math.floor(v * n), dust = e < 0.12, c = bell(q, 2), w = (0.36 + 0.16 * (1 - t)) * (0.4 + 0.6 * s.full);
        const p = P(t, k, dust ? v * 40 : c * w, bell(q, 12) * 0.06, bell(v, 22) * (0.06 + 0.05 * (1 - t)) + (dust ? 0.12 * hash(v, 4) : 0)), far = Math.abs(c); p[4] = dust ? 0.4 : 1 - 0.65 * far; if (far < 0.1 && !dust) p[6] = hash(q, 30) < 0.6 ? GOLD : PALE; return loosen(p, x, s.wild, 1.3); },   // 旋臂中间一线是金的
      hang(d, th) { const t = 0.05 + d * 0.8; return P(t, Math.round((th - t * twist) / TAU * n), 0, 0, -0.02).slice(0, 3); },
      cut: t => t > 0.6 && t < 0.7,   // 从一条旋臂跳到另一条，中间不挂东西
      path(t) { const q = t < 0.3 ? P(t / 0.3 * 0.93, 0, 0.1, 0.03, 0) : t < 0.6 ? P((0.6 - t) / 0.3 * 0.93, 1, 0.1, 0.03, 0) : t < 0.7 ? P(0, 1 + (t - 0.6) * 10, 0.1, 0.03, 0) : P((t - 0.7) / 0.3 * 0.93, 2, 0.1, 0.03, 0); return [q[0], q[1], q[2], q[5], q[3]]; } };
  },
};
