import { DEFAULT, SHAPES } from './engine.js';
// 整套搭配：一键换好颜色、彩灯、树顶、缠绕、挂饰和背景。d 里每项是 [种类, 颜色, 个数, 大小]
export const THEMES = {
  classic: { name: '经典红金', palette: 'pine', lights: 'warm', nLights: 220, top: 'star', metal: 'gold', garland: 'beads', garlandColor: 'gold', turns: 6, snow: 0.35, berries: 60, bg: { base: 'night' },
    d: [['ball', 'red', 12, 1], ['band', 'wine', 8, 1.1], ['ball', 'gold', 10, 0.8], ['bow', 'red', 7, 1]] },
  snow: { name: '雪原银白', palette: 'frost', lights: 'white', nLights: 240, top: 'snowflake', metal: 'silver', garland: 'beads', garlandColor: 'silver', turns: 6, snow: 1, berries: 0, bg: { base: 'blue', snow: 0.8 },
    d: [['ball', 'silver', 10, 0.95], ['ball', 'white', 8, 0.8], ['flake', '', 9, 1.1], ['icicle', '', 12, 1], ['drop', 'silver', 6, 1]] },
  midnight: { name: '午夜蓝金', palette: 'navy', lights: 'warm', nLights: 260, top: 'north', metal: 'gold', garland: 'ribbon', garlandColor: 'champ', turns: 5, snow: 0.1, berries: 0, bg: { base: 'blue', moon: true, stars: 0.8, glitter: 0.2 },
    d: [['ball', 'gold', 11, 0.95], ['band', 'blue', 8, 1.1], ['star', 'gold', 9, 1], ['drop', 'champ', 7, 1]] },
  candy: { name: '粉色糖果', palette: 'pink', lights: 'warm', nLights: 200, top: 'bow', metal: 'rose', garland: 'beads', garlandColor: 'white', turns: 7, snow: 0.4, berries: 0, bg: { base: 'violet', snow: 0.5 },
    d: [['ball', 'white', 10, 0.85], ['ball', 'pink', 10, 1.05], ['cane', '', 9, 1.1], ['bow', 'pink', 6, 0.9], ['drop', 'champ', 5, 1]] },
  forest: { name: '森林小屋', palette: 'deep', lights: 'warm', nLights: 180, top: 'deer', metal: 'gold', garland: 'lights', garlandColor: 'gold', turns: 6, snow: 0.6, berries: 170, base: 'bucket', bg: { base: 'forest', snow: 0.5 },
    d: [['cone', '', 14, 1.1], ['ginger', '', 7, 1.05], ['sock', 'red', 5, 1], ['bell', 'gold', 6, 0.95]] },
  black: { name: '黑金', palette: 'blackgold', lights: 'warm', nLights: 200, top: 'star', metal: 'gold', garland: 'ribbon', garlandColor: 'black', turns: 5, snow: 0, berries: 0, bg: { base: 'black', glitter: 0.5, snow: 0, stars: 0.2 },
    d: [['ball', 'gold', 12, 1], ['ball', 'black', 9, 1.05], ['drop', 'gold', 8, 1.05], ['star', 'champ', 6, 0.9]] },
  velvet: { name: '丝绒酒红', palette: 'winegold', lights: 'warm', nLights: 220, top: 'angel', metal: 'gold', garland: 'ribbon', garlandColor: 'champ', turns: 5, snow: 0, berries: 0, bg: { base: 'wine', glitter: 0.25, snow: 0.15 },
    d: [['ball', 'wine', 10, 1.05], ['ball', 'champ', 10, 0.85], ['band', 'wine', 7, 1.1], ['bow', 'champ', 7, 0.95]] },
  aurora: { name: '极光', palette: 'fir', lights: 'color', nLights: 260, top: 'star', metal: 'silver', garland: 'lights', garlandColor: 'silver', turns: 7, snow: 0.7, berries: 0, bg: { base: 'night', aurora: true, stars: 0.9, bokeh: 0.2 },
    d: [['ball', 'teal', 10, 1], ['ball', 'purple', 9, 0.9], ['ball', 'silver', 8, 0.8], ['flake', '', 8, 1]] },
  kids: { name: '热闹童趣', palette: 'pine', lights: 'color', nLights: 260, top: 'snowman', metal: 'natural', garland: 'beads', garlandColor: 'red', turns: 6, snow: 0.7, berries: 0, base: 'gifts', bg: { base: 'dusk', snow: 0.7, bokeh: 0.3 },
    d: [['ginger', '', 7, 1.15], ['cane', '', 8, 1.15], ['sock', 'red', 5, 1.1], ['ball', 'blue', 7, 0.95], ['ball', 'gold', 7, 0.95], ['gift', 'green', 5, 1.1], ['star', 'gold', 5, 1]] },
};
const pseudo = seed => { let s = (seed * 7919 + 101) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// 一套搭配改到哪些设置（树形和位置不动）
export function themeCfg(k) {
  const T = THEMES[k], c = { base: T.base || 'none', sparkle: true, twinkle: true }; for (const q of ['palette', 'lights', 'nLights', 'top', 'metal', 'garland', 'garlandColor', 'turns', 'snow', 'berries']) c[q] = T[q];
  c.bg = { ...DEFAULT.bg, ...T.bg }; return c;
}
// 这套搭配的挂饰。同一个 seed 每次摆出来都一样，所以链接里只要记 seed。a：第几个，挪过的就没有 a 了
export function themeDecos(k, seed) {
  const R = pseudo(seed), items = []; for (let i = 0; i < 5; i++) R();
  THEMES[k].d.forEach(([t, c, n, s]) => { for (let i = 0; i < n; i++) items.push({ t, c, s: s * (0.92 + R() * 0.16), k: R() }); });
  items.sort((a, b) => a.k - b.k).forEach(i => delete i.k); return spread([], items, SHAPES.classic, 0, R).map((d, a) => ({ ...d, a }));
}
// 均匀地撒：每次试十几个位置，挑离已有装饰最远的那个，不会挤成一堆
export function spread(have, items, shape, now = 0, R = Math.random) {
  const pts = have.map(d => [d.u, d.th]), out = [], rad = u => shape.w * Math.pow(1 - u, shape.curve);
  const D = (a, b) => { let dt = Math.abs(a[1] - b[1]) % (Math.PI * 2); if (dt > Math.PI) dt = Math.PI * 2 - dt; return Math.hypot(dt * (rad(a[0]) + rad(b[0])) / 2, (a[0] - b[0]) * shape.h); };
  items.forEach((it, i) => { let best = null, bd = -1;
    for (let k = 0; k < 16; k++) { const c = [0.05 + 0.82 * (1 - Math.sqrt(R())), R() * Math.PI * 2], m = pts.reduce((v, p) => Math.min(v, D(c, p)), 9); if (m > bd) { bd = m; best = c; } }
    pts.push(best); out.push({ ...it, u: best[0], th: best[1], seed: (R() * 1e6) | 0, born: now ? now + i * 0.03 : 0 }); });
  return out;
}
