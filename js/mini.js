// 界面里的小树缩略图：用真实的配色和轮廓画，不是贴图
import { paletteOf, LIGHT_SETS, SHAPES, bgOf } from './engine.js';
import { geometry } from './forms.js';
import { DECO_COLORS, topperIcon } from './shapes.js';
const css = (c, g = 1) => `rgb(${c.map(v => Math.round(Math.pow(Math.min(1, v * g), 1 / 2.2) * 255)).join()})`;
export function miniTree({ shape = SHAPES.classic, palette = 'pine', custom, lights = 'warm', top = 'star', metal = 'gold', garland, garlandColor, d = [], bg = null, w = 120, h = 150, dots = 1500 }) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (bg) { const B = bgOf(bg), sh = v => css(v.map(x => 1 - Math.exp(-x * 1.25)), 1.3), g = B.v ? c.createLinearGradient(0, 0, 0, h) : c.createRadialGradient(w / 2, h * 0.58, 0, w / 2, h * 0.58, h * 0.8); g.addColorStop(0, sh(B.v ? B.c0 : B.c1)); g.addColorStop(1, sh(B.v ? B.c1 : B.c0)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  const pal = paletteOf({ palette, custom }), k = h * (top === 'none' ? 0.92 : 0.8) / 4, y0 = h * 0.93, H = shape.h * k, W = shape.w * k, tier = u => 1 - (shape.tiers || 0) * 0.3 * ((u * 7) % 1), env = u => W * Math.pow(1 - u, shape.curve) * tier(u), X = w / 2;
  if (shape.form) {   // 特别的树形：用真正的骨架撒点，再按大小放进格子
    const g = geometry({ shape, seed: 5 }), b = g.box, q = Math.min(h * 0.86 / (b[1] - b[0] + 0.1), w * 0.86 / (b[2] * 2)), cy = (b[0] + b[1]) / 2, P = [], dot = (p, col, l) => P.push([p[2], X + p[0] * q, h / 2 - (p[1] - cy) * q, css(col, l)]);
    if (g.trunk) for (let i = 0; i < 160; i++) { const u = R() * 0.95; dot(g.warp([(R() - 0.5) * 0.09, g.YB - 0.15 + u * (g.H + 0.1), -0.2]), [0.16, 0.1, 0.06], 1.6); }
    for (let i = 0; i < dots * 1.6; i++) { const u0 = 1 - Math.sqrt(R()), th = R() * Math.PI * 2, u = g.snap(g.map(u0), th), e = g.env(u), r = e * (form => form === 'sparse' ? Math.sqrt(R()) : 0.86 + 0.18 * R())(g.form), rb = g.rib && g.rib(R(), R(), R(), 1), p = rb || [Math.cos(th) * r, g.YB + u * g.H - (g.form === 'sparse' ? 0.12 * r : 0) + (R() - 0.5) * 0.04, Math.sin(th) * r], x = p[0], z = p[2]; if (z < -0.1 && !g.rib && g.form !== 'sparse') continue; if (g.form === 'sparse' && Math.sin(Math.floor(th * 7) * 12.9 + Math.floor(u * 8) * 7) < 0.1) continue;
      const n = x / Math.max(0.05, Math.hypot(x, z)); g.warp(p); p[1] += z * 0.12; dot(p, rb && rb[6] ? rb[6] : pal(rb ? rb[3] : u, th)[R() < 0.6 ? 0 : 2], (0.75 + 1.5 * Math.max(0, -n * 0.6 + 0.45) * (0.6 + 0.6 * R())) * (0.35 + 0.65 * g.shade(u, th)) * (z < -0.1 ? 0.45 : 1)); }
    P.sort((a, b) => a[0] - b[0]); for (const p of P) { c.fillStyle = p[3]; c.fillRect(p[1] - 0.8, p[2] - 0.8, 1.7, 1.7); } return cv;
  }
  for (let i = 0; i < dots; i++) { const u = 1 - Math.sqrt(R()), th = R() * Math.PI, x = -Math.cos(th), r = env(u) * (0.8 + 0.25 * R()), p = pal(u, th * 2)[R() < 0.6 ? 0 : 2], l = 0.75 + 1.5 * Math.max(0, -x * 0.6 + 0.45) * (0.6 + 0.6 * R()); c.fillStyle = css(p, l); c.fillRect(X + x * r - 0.8, y0 - u * H + 3 * Math.abs(x), 1.8, 1.8); }
  const wind = (n, fn) => { for (let t = 0; t < 4.5; t++) for (let i = 0; i <= n; i++) { const a = i / n, u = 0.08 + (t + a * 0.8) / 4.9, x = -Math.cos(a * Math.PI); if (u < 0.92) fn(X + x * env(u) * 0.97, y0 - u * H + 5 * Math.sin(a * Math.PI) * (1 - u)); } };
  if (garland === 'beads') { c.fillStyle = css(DECO_COLORS[garlandColor], 1.35); wind(20, (x, y) => c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8)); }
  if (garland === 'ribbon') { c.fillStyle = css(DECO_COLORS[garlandColor], 1.25); wind(70, (x, y) => c.fillRect(x - 1, y - 1.5, 2, 3.2)); }
  const ball = (x, y, r, col) => { const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r); g.addColorStop(0, css(col.map(v => v + 0.35))); g.addColorStop(0.45, css(col, 1.25)); g.addColorStop(1, css(col, 0.45)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const cols = d.filter(q => q[1]).map(q => DECO_COLORS[q[1]]); if (cols.length) for (let i = 0; i < 17; i++) { const u = 0.05 + 0.78 * (i / 17), x = Math.sin(i * 2.4) * 0.82; ball(X + x * env(u), y0 - u * H + 2, 3.4 - u * 1.2, cols[i % cols.length]); }
  const LS = (LIGHT_SETS[lights] || LIGHT_SETS.warm).c; if (LS.length) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const u = 1 - Math.sqrt(R()), x = X + (R() * 2 - 1) * env(u) * 0.85, y = y0 - u * H, q = LS[i % LS.length], g = c.createRadialGradient(x, y, 0, x, y, 4.5); g.addColorStop(0, css(q)); g.addColorStop(0.25, css(q, 0.25)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 5, y - 5, 10, 10); } c.globalCompositeOperation = 'source-over'; }
  if (top && top !== 'none' && top !== 'mine') { const ic = topperIcon(top, metal, 56), q = h * 0.165; c.drawImage(ic, X - q / 2, y0 - H - q * 0.86, q, q); }
  return cv;
}
