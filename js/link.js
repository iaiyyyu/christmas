// 把一棵树压进很短的链接里：只记“和哪一套搭配不一样”，不一样的地方按位存。不需要服务器，链接永远有效。
// 注意：下面的顺序和位数定了就不能改，不然发出去的旧链接会变样。新增的选项只能加在后面。
import { DEFAULT, SHAPES } from './engine.js';
import { FONTS } from './fonts.js';
import { THEMES, themeCfg, themeDecos } from './themes.js';

const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const E = {
  theme: ['classic', 'snow', 'midnight', 'candy', 'forest', 'black', 'velvet', 'aurora', 'kids'],
  palette: ['pine', 'deep', 'blue', 'frost', 'gold', 'pink', 'fir', 'ice', 'champ', 'wine', 'mint', 'lavender', 'coral', 'navy', 'graphite', 'xmas', 'redcyan', 'goldsilver', 'bluewhite', 'pinkgold', 'purplegold', 'blackgold', 'greengold', 'redgold', 'tealviolet', 'cedar', 'dusk', 'midnight', 'rosegold', 'redcyang', 'tealgold', 'frostfor', 'winegold', 'deepsea', 'lavsilver', 'sakuraw', 'amber', 'custom'],
  lights: ['warm', 'white', 'color', 'none'],
  top: ['star', 'north', 'deer', 'bird', 'angel', 'bow', 'snowflake', 'heart', 'moon', 'bell', 'snowman', 'none'],
  metal: ['gold', 'silver', 'rose', 'red', 'snow', 'natural', 'custom'],
  garland: ['none', 'beads', 'ribbon', 'lights'],
  base: ['none', 'bucket', 'gifts'],
  preset: ['classic', 'slim', 'round', 'tiered', 'wild', 'little', 'bend', 'tier3', 'spiral', 'ribbon', 'sparse', 'balls', 'heart', 'twin', 'strings', 'galaxy'],
  form: ['cone', 'bend', 'tier3', 'spiral', 'ribbon', 'sparse', 'balls', 'heart', 'twin', 'strings', 'galaxy'],
  bg: ['night', 'blue', 'warm', 'forest', 'violet', 'wine', 'dusk', 'dawn', 'black', 'custom'],
  deco: ['ball', 'band', 'drop', 'light', 'bell', 'bow', 'cane', 'flake', 'star', 'cone', 'icicle', 'ginger', 'sock', 'gift', 'berry'],
  color: ['', 'red', 'gold', 'silver', 'blue', 'green', 'white', 'pink', 'purple', 'wine', 'champ', 'teal', 'black', 'warm'],
  song: ['wish', 'jingle', 'silent', 'none'],
};
const en = (k, n = 4) => [n, v => Math.max(0, E[k].indexOf(v)), v => E[k][v] ?? E[k][0]];
const num = (lo, hi, st) => { const m = Math.round((hi - lo) / st), n = Math.ceil(Math.log2(m + 1)); return [n, v => Math.max(0, Math.min(m, Math.round((v - lo) / st))), v => Math.round((lo + Math.min(m, v) * st) * 1000) / 1000]; };
const bool = [1, v => v ? 1 : 0, v => !!v], hex = [24, v => parseInt((v || '#000000').slice(1), 16), v => '#' + v.toString(16).padStart(6, '0')];
const F = [
  ['palette', en('palette', 6)], ['lights', en('lights', 3)], ['nLights', num(0, 420, 10)], ['twinkle', bool], ['snow', num(0, 1, 0.05)], ['berries', num(0, 260, 10)], ['sparkle', bool],
  ['top', en('top', 5)], ['metal', en('metal', 4)], ['seed', [17, v => v & 131071, v => v]], ['garland', en('garland', 3)], ['garlandColor', en('color')], ['turns', num(3, 10, 1)], ['base', en('base', 3)],
  ['glow', num(0.4, 1.7, 0.01)], ['topSize', num(0.5, 2.4, 0.01)],
  ['shape.h', num(2.4, 4.1, 0.05)], ['shape.w', num(0.85, 1.85, 0.01)], ['shape.curve', num(0.55, 1.25, 0.01)], ['shape.full', num(0.5, 1.25, 0.01)], ['shape.droop', num(0, 1, 0.01)], ['shape.tiers', num(0, 1, 0.01)], ['shape.wild', num(0, 1, 0.01)],
  ['custom.a', hex], ['custom.b', hex], ['custom.mode', [2, v => Math.max(0, ['grad', 'mix', 'solid'].indexOf(v)), v => ['grad', 'mix', 'solid'][v] || 'grad']],
  ['bg.base', en('bg')], ['bg.snow', num(0, 1, 0.01)], ['bg.wind', num(-1, 1, 0.01)], ['bg.stars', num(0, 1, 0.01)], ['bg.bokeh', num(0, 1, 0.01)], ['bg.glitter', num(0, 1, 0.01)], ['bg.aurora', bool], ['bg.moon', bool], ['bg.meteor', bool],
  ['bg.ca', hex], ['bg.cb', hex], ['bg.cm', [1, v => v === 'r' ? 1 : 0, v => v ? 'r' : 'v']],
  ['pos.x', num(-1.4, 1.4, 0.01)], ['pos.y', num(-1.6, 1.6, 0.01)], ['pos.s', num(0.12, 2.2, 0.01)],
  ['shape.form', en('form', 5)],
  ['shape.turns', [8, v => v == null ? 0 : 1 + Math.max(0, Math.min(200, Math.round(v / 0.05))), v => v ? Math.round((v - 1) * 5) / 100 : undefined]],
  ['topC', hex],
];
const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o), put = (o, p, v) => { const [a, b] = p.split('.'); if (b) (o[a] = o[a] || {})[b] = v; else o[a] = v; };
const CUSTOM = { a: '#1f6b45', b: '#d8b46a', mode: 'grad' }, EXTRA_S = num(0.5, 2.05, 0.05), EXTRA_U = num(0, 1, 1 / 127), TAU = Math.PI * 2;

const ST_S = num(0.6, 2.2, 0.05), ST_P = num(0, 1, 1 / 62);   // 话的大小和位置

class Bits {
  constructor(s) { this.b = []; this.i = 0; if (s) for (const c of s) { const v = A64.indexOf(c); if (v < 0) throw new Error('link'); for (let k = 5; k >= 0; k--) this.b.push(v >> k & 1); } }
  w(v, n) { for (let k = n - 1; k >= 0; k--) this.b.push(Math.floor(v / 2 ** k) % 2); return this; }
  r(n) { if (this.i + n > this.b.length) throw new Error('link'); let v = 0; while (n--) v = v * 2 + this.b[this.i++]; return v; }
  str() { let s = ''; for (let i = 0; i < this.b.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v = v * 2 + (this.b[i + k] || 0); s += A64[v]; } return s; }
}

// 文字：常用汉字、字母和标点每个只占 12 位（链接里 2 个字符），少见的字再用长一点的写法
let CH = null;
function chars() {
  if (CH) return CH; const L = []; try { const td = new TextDecoder('gb18030'); for (let a = 0xB0; a <= 0xD7; a++) for (let b = 0xA1; b <= 0xFE; b++) { if (a === 0xD7 && b > 0xF9) break; L.push(td.decode(new Uint8Array([a, b]))); } } catch (e) { L.length = 0; }
  while (L.length < 3755) L.push(''); for (let c = 32; c < 127; c++) L.push(String.fromCharCode(c)); L.push(...'\n，。！？、；：“”‘’（）《》…—·～♥❤\uFE0F');
  const M = new Map(); L.forEach((c, i) => { if (c && !M.has(c)) M.set(c, i); }); return CH = { L, M };
}
function wText(o, s) {
  const { M } = chars(), u8 = new TextEncoder().encode(s); let n = 0; for (let i = 0; i < s.length; i++) n += M.has(s[i]) ? 12 : 28;
  if (u8.length * 8 < n) { o.w(0, 1).w(u8.length, 9); for (const v of u8) o.w(v, 8); } else { o.w(1, 1).w(s.length, 9); for (let i = 0; i < s.length; i++) M.has(s[i]) ? o.w(M.get(s[i]), 12) : o.w(4095, 12).w(s.charCodeAt(i), 16); }
}
function rText(o) {
  const k = o.r(1), n = o.r(9); if (!k) return new TextDecoder().decode(Uint8Array.from({ length: n }, () => o.r(8)));
  const { L } = chars(); let s = ''; for (let i = 0; i < n; i++) { const v = o.r(12); s += v === 4095 ? String.fromCharCode(o.r(16)) : L[v] || ''; } return s;
}

const baseOf = t => ({ ...JSON.parse(JSON.stringify(DEFAULT)), ...(t ? themeCfg(t) : {}), custom: { ...CUSTOM } });

// cfg、decos 是现在这棵树；gift = { to, msg, from, song }
export function encodeLink(cfg, decos, gift = {}) {
  const o = new Bits(), au = cfg.auto && E.theme.includes(cfg.auto.t) ? cfg.auto : null, B = baseOf(au && au.t), c = { ...cfg, custom: { ...CUSTOM, ...cfg.custom } };
  if (c.top === 'mine') { c.top = B.top; c.metal = B.metal; } if (c.bg.base === 'photo') { c.bg = { ...c.bg, base: B.bg.base }; c.pos = { x: 0, y: 0, s: 1 }; }   // 自己的照片放不进链接
  if (c.metal !== 'custom') c.topC = B.topC; if (c.palette !== 'custom') c.custom = B.custom; if (c.bg.base !== 'custom') c.bg = { ...c.bg, ca: B.bg.ca, cb: B.bg.cb, cm: B.bg.cm };
  o.w(0, 3).w(au ? E.theme.indexOf(au.t) : 15, 4); if (au) o.w(au.s, 16);
  const pre = SHAPES[c.preset] && c.preset !== 'classic' ? c.preset : ''; o.w(pre ? 1 : 0, 1); if (pre) { o.w(E.preset.indexOf(pre), 4); Object.assign(B.shape, SHAPES[pre]); }
  F.forEach(([p, [n, f]], i) => { const v = f(get(c, p)); if (v !== f(get(B, p))) o.w(i, 6).w(v, n); }); o.w(63, 6);
  const D = decos.filter(d => d.t !== 'mine'), N = au ? themeDecos(au.t, au.s).length : 0, on = new Set(D.map(d => d.a).filter(a => a != null && a < N)), X = D.filter(d => d.a == null || !au);
  if (au) { const all = on.size === N; o.w(all ? 0 : 1, 1); if (!all) { o.w(on.size ? 1 : 0, 1); if (on.size) for (let i = 0; i < N; i++) o.w(on.has(i) ? 1 : 0, 1); } }
  const ex = X.slice(0, 255); o.w(ex.length ? 1 : 0, 1); if (ex.length) { o.w(ex.length, 8); for (const d of ex) o.w(E.deco.indexOf(d.t), 5).w(Math.max(0, E.color.indexOf(d.c || '')), 4).w(EXTRA_S[1](d.s), 5).w(EXTRA_U[1](d.u), 7).w(Math.round((((d.th % TAU) + TAU) % TAU) / TAU * 256) % 256, 8); }
  o.w(Math.max(0, E.song.indexOf(gift.song || 'wish')), 3);
  const T = [gift.to || '', gift.msg || '', gift.from || '']; o.w(T.some(Boolean) ? 1 : 0, 1); if (T.some(Boolean)) { wText(o, T.join('\u0000'));
    const s = [Math.max(0, FONTS.findIndex(f => f.id === gift.font)), ST_S[1](gift.size ?? 1), ST_P[1](gift.x ?? 0.5), ST_P[1](gift.y ?? 1)], def = [0, ST_S[1](1), ST_P[1](0.5), ST_P[1](1)]; if (s.join() !== def.join()) { o.w(1, 1).w(Math.min(31, s[0]), 5); if (s[0] >= 31) o.w(s[0] - 31, 6); o.w(s[1], 6).w(s[2], 6).w(s[3], 6); } }
  return o.str();
}
export function decodeLink(s) {
  const o = new Bits(s); if (o.r(3) !== 0) throw new Error('link');
  const t = E.theme[o.r(4)], au = t ? { t, s: o.r(16) } : null, c = baseOf(t); delete c.auto; if (au) c.auto = au; c.theme = t || '';
  if (o.r(1)) { const p = E.preset[o.r(4)]; c.preset = p; c.shape = { ...SHAPES[p] }; delete c.shape.name; delete c.shape.hide; }
  for (let i; (i = o.r(6)) !== 63;) { if (!F[i]) throw new Error('link'); const [p, [n, , g]] = F[i]; put(c, p, g(o.r(n))); if (p.startsWith('shape.')) c.preset = ''; }
  let d = au ? themeDecos(au.t, au.s) : []; if (au && o.r(1)) d = o.r(1) ? d.filter(() => o.r(1)) : [];
  if (o.r(1)) for (let n = o.r(8); n--;) { const k = E.deco[o.r(5)] || 'ball', q = { t: k, c: E.color[o.r(4)] || '', s: EXTRA_S[2](o.r(5)), u: EXTRA_U[2](o.r(7)), th: o.r(8) / 256 * TAU, born: 0 }; q.seed = Math.round(q.u * 7919 + q.th * 104729); d.push(q); }
  const gift = { song: E.song[o.r(3)] || 'wish', to: '', msg: '', from: '' }; if (o.r(1)) [gift.to, gift.msg, gift.from] = [...rText(o).split('\u0000'), '', ''];
  try { if (o.r(1)) { let k = o.r(5); if (k === 31) k += o.r(6); gift.font = (FONTS[k] || FONTS[0]).id; gift.size = ST_S[2](o.r(6)); gift.x = ST_P[2](o.r(6)); gift.y = ST_P[2](o.r(6)); } } catch (e) { }   // 旧链接没有这一段
  return { cfg: c, decos: d, gift };
}
