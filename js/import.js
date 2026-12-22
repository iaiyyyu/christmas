// 把导入的图片变成粒子模型，全部在自己的浏览器里算，不上传。
// 1. prepareImage：去背景；2. makeModel：由轮廓鼓出厚度、由明暗推出凹凸，再把粒子均匀地撒在表面上。
const MAX = 360;

function toCv(img, sx, sy, sw, sh, max) {
  const k = Math.min(1, max / Math.max(sw, sh)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k));
  const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height); return cv;
}
const quant = (a, q) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0;

// 连成一片的区域；fn(下标数组) 返回后继续找下一片
function regions(ok, w, h, fn) {
  const seen = new Uint8Array(w * h), st = [];
  for (let s = 0; s < w * h; s++) { if (seen[s] || !ok[s]) continue; const L = []; seen[s] = 1; st.push(s);
    while (st.length) { const i = st.pop(), x = i % w; L.push(i);
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && ok[j]) { seen[j] = 1; st.push(j); } }
    fn(L); }
}

// 去掉背景，直接改 d 里的透明度；去不掉（背景太花）就返回 false
function cutout(d, w, h) {
  const N = w * h, E = []; for (let x = 0; x < w; x++) E.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) E.push(y * w, y * w + w - 1);
  // 四周的底色可能有渐变：每个颜色拟合一个平面，先从中位数出发，去掉不合群的点再拟合
  const pl = [0, 1, 2].map(c => [quant(E.map(i => d[i * 4 + c]).sort((a, b) => a - b), 0.5), 0, 0]);
  const X = i => (i % w) / w - 0.5, Y = i => ((i / w) | 0) / h - 0.5;
  const off = i => { const x = X(i), y = Y(i); let s = 0; for (let c = 0; c < 3; c++) s += Math.abs(d[i * 4 + c] - pl[c][0] - pl[c][1] * x - pl[c][2] * y); return s; };
  for (let it = 0; it < 3; it++) { const lim = Math.max(24, quant(E.map(off).sort((a, b) => a - b), 0.6) * 1.6), I = E.filter(i => off(i) <= lim); if (I.length < E.length * 0.4) break;
    let sx = 0, sy = 0; for (const i of I) { sx += X(i); sy += Y(i); } sx /= I.length; sy /= I.length;
    let xx = 1e-6, yy = 1e-6, xy = 0; for (const i of I) { const x = X(i) - sx, y = Y(i) - sy; xx += x * x; yy += y * y; xy += x * y; }
    const det = xx * yy - xy * xy; if (det < 1e-3) break;
    for (let c = 0; c < 3; c++) { let m = 0, xv = 0, yv = 0; for (const i of I) m += d[i * 4 + c]; m /= I.length; for (const i of I) { const v = d[i * 4 + c] - m; xv += (X(i) - sx) * v; yv += (Y(i) - sy) * v; }
      const a = (xv * yy - yv * xy) / det, b = (yv * xx - xv * xy) / det; pl[c] = [m - a * sx - b * sy, a, b]; } }
  const noise = quant(E.map(off).sort((a, b) => a - b), 0.6); if (noise > 60) return false;
  const tol = Math.min(130, noise * 2.5 + 16), D = new Float32Array(N), near = new Uint8Array(N), pass = new Uint8Array(N);
  for (let i = 0; i < N; i++) { D[i] = off(i); near[i] = D[i] < tol ? 1 : 0; }
  // 轮廓线上一两个像素的缺口不能漏进去：往里走的时候要求四周也都是底色
  for (let i = 0; i < N; i++) { const x = i % w; pass[i] = near[i] && (x === 0 || near[i - 1]) && (x === w - 1 || near[i + 1]) && (i < w || near[i - w]) && (i >= N - w || near[i + w]) ? 1 : 0; }
  const gone = new Uint8Array(N), isE = new Uint8Array(N); for (const i of E) isE[i] = 1;
  regions(pass, w, h, L => { if (L.some(i => isE[i])) { for (const i of L) gone[i] = 1; return; }
    // 围在里面的底色：和底色几乎一模一样才算镂空（光环中间），有一点点明暗的是物体自己（雪人的肚子）
    if (L.length < 12) return; const v = L.map(i => D[i]).sort((a, b) => a - b); if (quant(v, 0.5) <= noise + 1.5 && quant(v, 0.9) <= noise * 1.5 + 4) for (const i of L) gone[i] = 1; });
  const g2 = gone.slice(); for (let i = 0; i < N; i++) if (!gone[i] && near[i]) { const x = i % w; if ((x > 0 && gone[i - 1]) || (x < w - 1 && gone[i + 1]) || (i >= w && gone[i - w]) || (i < N - w && gone[i + w])) g2[i] = 1; }
  const keep = g2.map(v => v ? 0 : 1); let big = 0; const parts = []; regions(keep, w, h, L => { parts.push(L); big = Math.max(big, L.length); });
  let left = 0; for (const L of parts) if (L.length < Math.max(10, big * 0.012)) for (const i of L) keep[i] = 0; else left += L.length;
  if (left < N * 0.03 || left > N * 0.96) return false;
  for (let i = 0; i < N; i++) if (!keep[i]) d[i * 4 + 3] = 0;
  return true;
}
function box(d, w, h) { let a = w, b = -1, c = h, e = -1; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 110) { const x = i % w, y = (i / w) | 0; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > e) e = y; } return b < 0 ? null : [a, c, b - a + 1, e - c + 1]; }

// 返回去好背景的画布。背景去不掉的照片原样返回，做成粒子时会给它加一个相框
export function prepareImage(img) {
  const W = img.width, H = img.height; let R = [0, 0, W, H], cv, whole;
  for (let go = 0; go < 2; go++) {
    cv = toCv(img, ...R, MAX); const c = cv.getContext('2d'), w = cv.width, h = cv.height, id = c.getImageData(0, 0, w, h), d = id.data;
    let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) clear++;
    if (clear < w * h * 0.02) { if (!cutout(d, w, h)) return whole || cv; c.putImageData(id, 0, 0); }
    const b = box(d, w, h); if (!b) return cv;
    if (go || Math.max(b[2], b[3]) > MAX * 0.8 || Math.max(R[2], R[3]) <= MAX) return cv;
    // 东西在图里很小：只取它那一块，重新来一遍，细节更多
    const k = R[2] / w, m = Math.max(b[2], b[3]) * 0.1 + 3, x0 = Math.max(0, (b[0] - m) * k), y0 = Math.max(0, (b[1] - m) * k); whole = cv;
    R = [x0, y0, Math.min(W, (b[0] + b[2] + m) * k) - x0, Math.min(H, (b[1] + b[3] + m) * k) - y0];
  }
  return cv;
}

function blur(src, w, h, r) {   // 三次方框模糊，约等于高斯
  let a = src, b = new Float32Array(w * h), c = new Float32Array(w * h); const n = 2 * r + 1;
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += x >= 0 && x < w ? a[o + x] : 0; for (let x = 0; x < w; x++) { b[o + x] = s / n; s += (x + r + 1 < w ? a[o + x + r + 1] : 0) - (x - r >= 0 ? a[o + x - r] : 0); } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += y >= 0 && y < h ? b[y * w + x] : 0; for (let y = 0; y < h; y++) { c[y * w + x] = s / n; s += (y + r + 1 < h ? b[(y + r + 1) * w + x] : 0) - (y - r >= 0 ? b[(y - r) * w + x] : 0); } }
    a = c;
  }
  return c;
}

// 返回 { n, pos, nor, col, ao, miny }，最长边是 2，点由疏到密排好
export function makeModel(src, want = 15000) {
  const P = 6, w = src.width + P * 2, h = src.height + P * 2, N = w * h, d = new Uint8ClampedArray(N * 4), s0 = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  for (let y = 0; y < src.height; y++) d.set(s0.subarray(y * src.width * 4, (y + 1) * src.width * 4), ((y + P) * w + P) * 4);
  const M = new Uint8Array(N), rgb = [0, 1, 2].map(() => new Float32Array(N)); let cnt = 0;
  for (let i = 0; i < N; i++) if (d[i * 4 + 3] > 110) { M[i] = 1; cnt++; for (let c = 0; c < 3; c++) rgb[c][i] = d[i * 4 + c] / 255; }
  if (cnt < 20) return null;
  const framed = cnt > src.width * src.height * 0.985, bw = Math.min(src.width, src.height) * 0.06, rim = new Float32Array(N).fill(9);   // rim：离相框外沿多远，以框宽为 1
  if (framed) { const rr = bw * 1.8, cx = w / 2 - 0.5, cy = h / 2 - 0.5; for (let i = 0; i < N; i++) { const qx = Math.abs(i % w - cx) - src.width / 2 + rr, qy = Math.abs(((i / w) | 0) - cy) - src.height / 2 + rr, e = rr - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
    if (e <= 0) M[i] = 0; else rim[i] = e / bw; } }
  // 轮廓最外一圈混进了底色，换成紧挨着的里面的颜色
  else { const core = new Uint8Array(N), out = rgb.map(a => a.slice()); for (let i = 0; i < N; i++) if (M[i] && M[i - 1] && M[i + 1] && M[i - w] && M[i + w]) core[i] = 1;
    for (let i = 0; i < N; i++) if (M[i] && !core[i]) { let k = 0; const s = [0, 0, 0]; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const j = i + y * w + x; if (core[j]) { k++; for (let c = 0; c < 3; c++) s[c] += rgb[c][j]; } } if (k) for (let c = 0; c < 3; c++) out[c][i] = s[c] / k; }
    for (let c = 0; c < 3; c++) rgb[c] = out[c]; }
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < N; i++) if (M[i]) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const sc = 2 / Math.max(x1 - x0 + 1, y1 - y0 + 1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  // 鼓起来的厚度：像往轮廓里充气，宽的地方厚、细的地方薄（解泊松方程）
  const u = new Float32Array(N); for (let it = 0; it < 170; it++) for (let p = 0; p < 2; p++) for (let y = 1; y < h - 1; y++) for (let x = 1 + ((y + p) & 1), i = y * w + x; x < w - 1; x += 2, i += 2) if (M[i]) u[i] += 1.93 * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 1) / 4 - u[i]);
  const L = new Float32Array(N), mf = Float32Array.from(M); for (let i = 0; i < N; i++) L[i] = rgb[0][i] * 0.3 + rgb[1][i] * 0.55 + rgb[2][i] * 0.15;
  const Lm = L.map((v, i) => v * M[i]), mb = r => { const a = blur(Lm, w, h, r), b = blur(mf, w, h, r); for (let i = 0; i < N; i++) a[i] /= Math.max(b[i], 1e-3); return a; }, b3 = mb(3), b9 = mb(9), b16 = mb(16);
  // 单色的雕塑，明暗就是凹凸；花花绿绿的图，深色多半只是颜色深，凹凸要收着点
  let sm = 0, sq = 0, ch = 0; for (let i = 0; i < N; i++) if (M[i]) { sm += L[i]; sq += L[i] * L[i]; ch += Math.max(rgb[0][i], rgb[1][i], rgb[2][i]) - Math.min(rgb[0][i], rgb[1][i], rgb[2][i]); }
  sm /= cnt; const bump = 1 - 0.7 * Math.min(1, Math.max(0, (ch / cnt + 1.2 * Math.sqrt(Math.max(0, sq / cnt - sm * sm)) - 0.18) / 0.22));
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, z = new Float32Array(N), zb = new Float32Array(N), ao = new Float32Array(N), det = new Float32Array(N), zm = framed ? 0.05 : 0.42;
  for (let i = 0; i < N; i++) { if (!M[i]) continue; const inner = rim[i] > 1, r = Math.sqrt(4 * Math.max(0, u[i])) * sc * 0.5, f = inner ? L[i] - b3[i] : 0;
    z[i] = zm * (1 - Math.exp(-r / zm)) + (inner ? clp(b3[i] - b16[i], -0.22, 0.22) * (framed ? 0.1 : 0.2) * bump : 0.075 * Math.sin(Math.PI * clp(rim[i], 0, 1)));
    zb[i] = z[i] + clp(f, -0.16, 0.16) * 0.11 * (0.4 + 0.6 * bump); det[i] = Math.min(1, Math.abs(f) * 9);
    ao[i] = inner ? 0.14 + 0.85 * Math.pow(clp((L[i] / Math.max(b9[i], 0.05) - 0.62) / 0.42, 0, 1), 1.15) : 0.95; }
  // 轮廓外的高度往外延一圈，不然边上的朝向会突然折下去
  const edge = (a, i, j) => M[j] ? a[j] : a[i];
  const nx = new Float32Array(N), ny = new Float32Array(N), cum = new Float64Array(N); let W = 0;
  for (let i = 0; i < N; i++) { if (M[i]) {
      const gx = (edge(zb, i, i + 1) - edge(zb, i, i - 1)) / 2 / sc, gy = (edge(zb, i, i + w) - edge(zb, i, i - w)) / 2 / sc, sx = z[i + 1] - z[i - 1], sy = z[i + w] - z[i - w];
      const rimIn = M[i - 1] && M[i + 1] && M[i - w] && M[i + w] ? 0 : 1, ox = rimIn ? (M[i - 1] - M[i + 1]) * 0.9 : 0, oy = rimIn ? (M[i - w] - M[i + w]) * 0.9 : 0;
      const X = -gx + ox, Y = gy - oy, l = Math.hypot(X, Y, 0.9); nx[i] = X / l; ny[i] = Y / l;
      W += Math.min(3, Math.sqrt(1 + (sx * sx + sy * sy) / 4 / sc / sc)) * (1 + 1.2 * det[i]); } cum[i] = W; }
  // 撒点：先按表面积撒出很多候选，再从大间距到小间距一轮轮挑，前面任意多个都是均匀的
  let sd = 9; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, K = want * 5, C = new Float32Array(K * 3), ci = new Int32Array(K);
  for (let k = 0; k < K; k++) { const t = R() * W; let a = 0, b = N - 1; while (a < b) { const m = (a + b) >> 1; if (cum[m] < t) a = m + 1; else b = m; }
    const jx = R() - 0.5, jy = R() - 0.5, sx = clp((edge(z, a, a + 1) - edge(z, a, a - 1)) / 2, -0.03, 0.03), sy = clp((edge(z, a, a + w) - edge(z, a, a - w)) / 2, -0.03, 0.03);
    ci[k] = a; C[k * 3] = (a % w + jx - cx) * sc; C[k * 3 + 1] = -(((a / w) | 0) + jy - cy) * sc; C[k * 3 + 2] = z[a] + sx * jx + sy * jy; }
  const got = [], used = new Uint8Array(K), nxt = new Int32Array(K);
  for (let r = 0.3; got.length < want && r > 0.002; r *= 0.86) { const G = Math.min(700, Math.ceil(2.1 / r) + 2), cs = 2.1 / (G - 2), head = new Int32Array(G * G).fill(-1), q = v => clp(Math.floor((v + 1.05) / cs) + 1, 1, G - 2);
    const put = k => { const c = q(C[k * 3]) * G + q(C[k * 3 + 1]); nxt[k] = head[c]; head[c] = k; }; got.forEach(put);
    for (let k = 0; k < K && got.length < want; k++) { if (used[k]) continue; const x = C[k * 3], y = C[k * 3 + 1], v = C[k * 3 + 2], gx = q(x), gy = q(y); let ok = true;
      for (let a = gx - 1; a <= gx + 1 && ok; a++) for (let b = gy - 1; b <= gy + 1 && ok; b++) for (let j = head[a * G + b]; j >= 0; j = nxt[j]) if ((C[j * 3] - x) ** 2 + (C[j * 3 + 1] - y) ** 2 + (C[j * 3 + 2] - v) ** 2 < r * r) { ok = false; break; }
      if (ok) { used[k] = 1; got.push(k); put(k); } } }
  const n = got.length, o = { n, framed, fat: clp(1.18 * Math.sqrt(cnt * sc * sc / 1.7), 1.05, 1.7), pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), col: new Float32Array(n * 3), ao: new Float32Array(n), miny: -(y1 - cy) * sc };
  let zs = 0; for (const k of got) zs += C[k * 3 + 2]; zs /= n;
  got.forEach((k, t) => { const i = ci[k], a = ao[i], lift = Math.min(1.6, Math.max(a, 0.5) / a);   // 图片本身已经有明暗了，颜色里补回来一些，免得暗两遍
    for (let c = 0; c < 3; c++) o.pos[t * 3 + c] = C[k * 3 + c]; o.pos[t * 3 + 2] -= zs; o.nor[t * 3] = nx[i]; o.nor[t * 3 + 1] = ny[i]; o.nor[t * 3 + 2] = Math.sqrt(Math.max(0, 1 - nx[i] ** 2 - ny[i] ** 2)); o.ao[t] = Math.min(0.99, a);
    const g = [0.85, 0.56, 0.2]; const q = rim[i] > 1 ? [0, 1, 2].map(c => Math.pow(rgb[c][i], 2.2) * lift) : g, m = 0.625 / Math.max(1, ...q); for (let c = 0; c < 3; c++) o.col[t * 3 + c] = q[c] * m; });   // 着色器里会乘回 1.6
  o.minz = o.pos.reduce((m, v, k) => k % 3 === 2 && v < m ? v : m, 9); return o;
}
