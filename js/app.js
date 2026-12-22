import { TreeEngine, PALETTES, LIGHT_SETS, SHAPES, DEFAULT, paletteOf, BGS, bgOf, topColor } from './engine.js';
import { IDLE, TURNS } from './forms.js';
import { TOPPERS, topperIcon, METALS, DECOS, decoIcon, DECO_COLORS, LIGHT_COLORS, GARLANDS, MINE, prepareImage, setMine, loadModel, modelReady } from './shapes.js';
import { spread, themeCfg, themeDecos } from './themes.js';
import { encodeLink, decodeLink } from './link.js';
import * as music from './music.js';
import { FONTS, GROUPS, family, scaleOf, ensure, previews } from './fonts.js';
import { miniTree } from './mini.js';
import { GIFEncoder, quantize, applyPalette } from '../vendor/gifenc.esm.js';

const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const KEY = 'xmas-tree-v1', clone = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const stage = $('#stage'), cv = $('#c'), panel = $('#panel'), phone = matchMedia('(max-width:860px)');
const GB = document.body.classList;
const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } };

// ---------- 状态 ----------
let cfg = clone(DEFAULT), decos = [];
let tool = 'ball', toolColor = {}, toolSize = 1, drag = 'turn', activeTab = 'shape';

const NOGIFT = { to: '', msg: '', from: '', song: 'wish', at: 0, font: 'song', size: 1, x: 0.5, y: 1, pic: 1 };
let gift = clone(NOGIFT);          // 送人时写的话和配乐
try { gift = { ...gift, ...JSON.parse(localStorage.getItem('xmas-tree-gift') || '{}') }; } catch (e) { }
let badLink = false, guest = false;                                                      // 正在看别人送的树：不能把自己存着的那棵盖掉

function loadState() {
  const m = location.hash.match(/^#t=([\w-]+)/), q = !m && location.hash.match(/^#([\w-]{5,})/);
  try { if (q) { const r = decodeLink(q[1]); cfg = r.cfg; cfg.base = 'none'; decos = r.decos.filter(d => !DECOS[d.t].hide); gift = { ...clone(NOGIFT), ...r.gift }; return 'link'; } } catch (e) { console.warn(e); badLink = true; history.replaceState(null, '', location.pathname + location.search); }
  try {
    if (m && !(gift = clone(NOGIFT), 0) && unpack(JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))))) return 'link';
    const s = localStorage.getItem(KEY); if (s && unpack(JSON.parse(s))) return 'own';
  } catch (e) { console.warn(e); }
  return '';
}
function unpack(j) {
  if (!j || !j.c) return false;
  const D = clone(DEFAULT); cfg = { ...D, ...j.c }; for (const k of ['shape', 'bg', 'pos']) cfg[k] = { ...D[k], ...(j.c[k] || {}) };
  if (!TOPPERS[cfg.top]) cfg.top = 'star'; cfg.base = 'none';   // 树底的摆设已经去掉了
  decos = (j.d || []).filter(a => DECOS[a[0]] && !DECOS[a[0]].hide).map(a => ({ t: a[0], c: a[1], s: a[2], u: a[3], th: a[4], seed: a[5], born: 0, ...(a[6] != null ? { a: a[6] } : {}) }));
  return true;
}
const r3 = v => Math.round(v * 1000) / 1000;
function pack() { return { c: cfg, d: decos.map(d => [d.t, d.c, r3(d.s), r3(d.u), r3(d.th), d.seed, ...(d.a != null ? [d.a] : [])]) }; }

const from = loadState(); guest = from === 'link';
if (!from) { applyTheme('classic'); cfg.theme = 'classic'; }        // 第一次来：直接给一棵打扮好的树
const eng = new TreeEngine(cv);
if (cfg.bg.base === 'photo') cfg.bg.base = 'night', cfg.wantPhoto = from === 'own';   // 照片要等从本机读出来
eng.setConfig(cfg, { regrow: true }); eng.setDecos(decos);
const onSize = () => { room(); eng.resize(); eng.paint(); };
new ResizeObserver(onSize).observe(stage);

// 每做一步就记一笔，左上角的撤销对所有改动都有用
const past = []; let last = JSON.stringify(pack()), saveT = 0;
function flush() { clearTimeout(saveT); if (guest) return; const now = JSON.stringify(pack()); if (now !== last) { past.push(last); if (past.length > 80) past.shift(); last = now; $('#undo').disabled = false; } try { localStorage.setItem(KEY, now); } catch (e) { } }
function persist() { clearTimeout(saveT); saveT = setTimeout(flush, 350); }
$('#undo').addEventListener('click', () => { flush(); if (!past.length) return; last = past.pop(); unpack(JSON.parse(last)); if (cfg.bg.base === 'photo' && !eng.photo) cfg.bg.base = 'night'; eng.setConfig(cfg); eng.setDecos(decos); sync(); try { localStorage.setItem(KEY, last); } catch (e) { } $('#undo').disabled = !past.length; });
addEventListener('pagehide', flush);

let raf = 0;
function apply() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; eng.setConfig(cfg); persist(); }); }   // 每一帧最多更新一次：拖滑块时树跟着手一点点变
function commitDecos() { eng.setDecos(decos); persist(); }

function applyTheme(k) {
  const D = DEFAULT.bg, keep = cfg.bg, T = themeCfg(k); Object.assign(cfg, T);
  cfg.bg = keep.base === 'photo' ? keep : { ...T.bg, ca: keep.ca || D.ca, cb: keep.cb || D.cb, cm: keep.cm || D.cm, bright: keep.bright ?? 1, blur: keep.blur || 0, shadow: keep.shadow ?? true };
  cfg.auto = { t: k, s: (Math.random() * 65536) | 0 }; decos = themeDecos(k, cfg.auto.s);   // 记住是哪一套、怎么摆的，分享的链接就能很短
}

// ---------- 手指：一指转动或移动，两指缩放加移动 ----------
const ptr = new Map(); let g = null;
const posOf = () => (cfg.pos = { ...DEFAULT.pos, ...(cfg.pos || {}) });
function moved() { const p = posOf(); p.x = clamp(p.x, -1.4, 1.4); p.y = clamp(p.y, -1.6, 1.6); p.s = clamp(p.s, 0.12, 2.2); syncPos(); apply(); }
function syncPos() { const p = posOf(); $('#recenter').hidden = Math.abs(p.x) + Math.abs(p.y) < 0.01 && Math.abs(p.s - 1) < 0.01; const r = $('#p-s'); r.value = p.s; paintRange(r); }
function startG() {
  const a = [...ptr.values()], p = posOf();
  if (a.length >= 2) { const m = eng.toNdc((a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2); g = { two: true, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, m, p: { ...p }, moved: 99 }; }
  else if (a.length) g = { x: a[0].x, y: a[0].y, m: eng.toNdc(a[0].x, a[0].y), p: { ...p }, moved: g ? 99 : 0, t: performance.now(), deco: -1 };
  else g = null;
}
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return;
  stage.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); g = ptr.size > 1 ? g : null; startG(); eng.drag = true; eng.vel = 0;
  if (!g.two && activeTab === 'deco' && tool !== 'erase' && !document.body.classList.contains('preview')) g.deco = eng.hitDeco(e.clientX, e.clientY, 20);
});
stage.addEventListener('pointermove', e => {
  const q = ptr.get(e.pointerId); if (!q || !g) return;
  const dx = e.clientX - q.x; q.x = e.clientX; q.y = e.clientY;
  if (g.two) { const a = [...ptr.values()]; if (a.length < 2) return; const k = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / g.d, m = eng.toNdc((a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2), p = posOf();
    p.s = clamp(g.p.s * k, 0.12, 2.2); const r = p.s / g.p.s; p.x = m[0] - (g.m[0] - g.p.x) * r; p.y = m[1] - (g.m[1] - g.p.y) * r; return moved(); }
  g.moved = Math.max(g.moved, Math.hypot(e.clientX - g.x, e.clientY - g.y)); if (g.moved < 7) return;
  if (g.deco >= 0) { const h = eng.pick(e.clientX, e.clientY); if (h && decos[g.deco]) { Object.assign(decos[g.deco], h, { born: 0 }); delete decos[g.deco].a; eng.setDecos(decos); g.dirty = true; } return; }   // 按住挂好的装饰拖到别处
  if (drag === 'move') { const m = eng.toNdc(e.clientX, e.clientY), p = posOf(); p.x = g.p.x + m[0] - g.m[0]; p.y = g.p.y + m[1] - g.m[1]; return moved(); }
  eng.rot += dx * 0.007; eng.vel = dx * 0.42;
});
function up(e) {
  if (!ptr.delete(e.pointerId) || !g) return;
  if (ptr.size) return startG();
  const tap = e.type === 'pointerup' && !g.two && g.moved < 7 && performance.now() - g.t < 600; if (g.dirty) persist(); if (g.moved < 7) eng.vel = 0; g = null; eng.drag = false;
  if (tap && activeTab === 'deco' && !document.body.classList.contains('preview')) place(e.clientX, e.clientY);
}
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { e.preventDefault(); const p = posOf(), m = eng.toNdc(e.clientX, e.clientY), s0 = p.s; p.s = clamp(s0 * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0012)), 0.12, 2.2); const r = p.s / s0; p.x = m[0] - (m[0] - p.x) * r; p.y = m[1] - (m[1] - p.y) * r; moved(); }, { passive: false });
function setDrag(m) { drag = m; $$('#seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); stage.classList.toggle('move', m === 'move'); }
$$('#seg button').forEach(b => b.addEventListener('click', () => { setDrag(b.dataset.m); hint(drag === 'move' ? '拖着树放到想要的位置，两指捏合改大小' : '拖动可以转树'); }));
$('#recenter').addEventListener('click', () => { cfg.pos = { x: 0, y: 0, s: 1 }; syncPos(); apply(); });

function place(x, y) {
  if (tool === 'erase') { const i = eng.hitDeco(x, y, 30); if (i < 0) return hint('点在挂好的装饰上就能取下'); decos.splice(i, 1); buzz(); return commitDecos(); }
  const hit = eng.pick(x, y); if (!hit) return hint('点在树上才能挂');
  decos.push({ t: tool, c: toolColor[tool] || '', s: toolSize, ...hit, seed: (Math.random() * 1e6) | 0, born: performance.now() / 1000 }); buzz(); commitDecos();
}
let hintT = 0;
function hint(t, ms = 2600) { const h = $('#hint'); h.textContent = t; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('on'), ms); }

// ---------- 面板：换页、拉高、收起 ----------
let sheet = 'half'; const navH = () => $('#grip').offsetHeight + $('nav').offsetHeight + 4, SH = { mini: navH, half: () => innerHeight * 0.46, tall: () => innerHeight * 0.74 };
function setSheet(s) { sheet = s; panel.style.setProperty('--sheet', SH[s]() + 'px'); }
{ let d = null; const grip = $('#grip');
  grip.addEventListener('pointerdown', e => { grip.setPointerCapture(e.pointerId); d = { y: e.clientY, h: panel.offsetHeight, m: 0 }; panel.classList.add('drag'); });
  grip.addEventListener('pointermove', e => { if (!d) return; d.m = Math.max(d.m, Math.abs(e.clientY - d.y)); panel.style.setProperty('--sheet', clamp(d.h + d.y - e.clientY, navH(), innerHeight * 0.8) + 'px'); });
  const end = () => { if (!d) return; panel.classList.remove('drag'); const h = panel.offsetHeight; setSheet(d.m < 6 ? (sheet === 'mini' ? 'half' : 'mini') : ['mini', 'half', 'tall'].reduce((a, b) => Math.abs(SH[a]() - h) < Math.abs(SH[b]() - h) ? a : b)); d = null; };
  grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  grip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet(sheet === 'mini' ? 'half' : 'mini'); } });
  const fit = () => { if (phone.matches) setSheet(sheet); }; fit(); addEventListener('resize', fit); }
$$('nav button').forEach(b => b.addEventListener('click', () => {
  if (phone.matches && (b.dataset.tab === activeTab || sheet === 'mini')) setSheet(sheet === 'mini' ? 'half' : 'mini');   // 再点一次当前页就收起来，把画面让给树
  activeTab = b.dataset.tab;
  $$('nav button').forEach(x => x.setAttribute('aria-selected', x === b)); $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + activeTab));
  words(); eng.auto = activeTab !== 'deco' && drag !== 'move'; stage.classList.toggle('placing', activeTab === 'deco');
  if (activeTab === 'deco') hint('点树上的位置挂上去'); else $('#hint').classList.remove('on');
}));

eng.bare = () => activeTab === 'shape' && !GB.contains('preview');   // 选树形时先不显示挂饰，看清楚树本身；预览、送人和别的页都照常显示
const syncers = []; function sync() { syncers.forEach(f => f()); }
const press = (el, get) => syncers.push(() => el.querySelectorAll('button[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === String(get()))));
function buttons(el, cls, items, get, set) {   // items: [key, 文字, 图(可选)]
  for (const [k, label, pic] of items) { const b = document.createElement('button'); b.className = cls; b.dataset.k = k; if (pic) b.append(typeof pic === 'string' ? document.createRange().createContextualFragment(pic) : pic); const t = document.createElement('span'); t.textContent = label; b.append(t); b.addEventListener('click', () => { set(k, b); sync(); }); el.append(b); }
  press(el, get);
}
function paintRange(r) { r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
function range(id, get, set) { const r = $('#' + id); r.addEventListener('input', () => { set(+r.value); paintRange(r); apply(); }); syncers.push(() => { r.value = get(); paintRange(r); }); }
function toggle(id, get, set) { const b = $('#' + id); b.addEventListener('click', () => { set(!get()); sync(); apply(); }); syncers.push(() => b.setAttribute('aria-pressed', !!get())); }
const dirty = () => { cfg.theme = ''; };

// 树形
buttons($('#presets'), 'tile', Object.entries(SHAPES).filter(([, v]) => !v.hide).map(([k, v]) => [k, v.name, miniTree({ shape: v, w: 104, h: 130, dots: 1100, lights: 'none', top: 'none' })]), () => cfg.preset, k => { cfg.preset = k; cfg.shape = { ...SHAPES[k] }; delete cfg.shape.name; delete cfg.shape.hide; buzz(); apply(); });
for (const [k, label, mn, mx, st] of [['h', '高矮', 2.4, 4.1, 0.05], ['w', '胖瘦', 0.85, 1.85, 0.01], ['curve', '轮廓', 0.55, 1.25, 0.01], ['full', '茂密', 0.5, 1.25, 0.01], ['droop', '下垂', 0, 1, 0.01], ['tiers', '分层', 0, 1, 0.01], ['wild', '随性', 0, 1, 0.01]]) {
  $('#sliders').insertAdjacentHTML('beforeend', `<div class="row"><label for="s-${k}">${label}</label><input type="range" id="s-${k}" min="${mn}" max="${mx}" step="${st}"></div>`);
  range('s-' + k, () => cfg.shape[k], v => { cfg.shape[k] = v; if (cfg.preset) { cfg.preset = ''; sync(); } });
}
$('#s-w').parentNode.insertAdjacentHTML('afterend', '<div class="row"><label for="s-turns">圈数</label><input type="range" id="s-turns" min="0" max="10" step="0.05"></div>');   // 只有一圈圈绕的树才有
{ const r = $('#s-turns'), T = () => TURNS[cfg.shape.form]; syncers.push(() => { const t = T(); r.parentNode.hidden = !t; if (t) { r.min = t[0]; r.max = t[1]; } }); range('s-turns', () => T() ? cfg.shape.turns ?? T()[2] : 1, v => { cfg.shape.turns = v; if (cfg.preset) { cfg.preset = ''; sync(); } }); }
syncers.push(() => { const no = IDLE[cfg.shape.form] || []; for (const k of ['curve', 'droop', 'tiers']) $('#s-' + k).parentNode.hidden = no.includes(k); });
$('#reseed').addEventListener('click', () => { cfg.seed = (Math.random() * 1e5) | 0; apply(); });

// 颜色
const css = (c, g = 1.6) => `rgb(${c.map(v => Math.round(Math.pow(Math.min(1, v * g), 1 / 2.2) * 255)).join(',')})`;
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
let bellId = 0;
function bellSvg(stops, dir) {   // 和小程序里一样的“铃铛”色块：金色的顶、亮面高光、底下的小铃舌
  const id = 'bg' + (bellId++), [x1, y1, x2, y2] = dir === 'v' ? [0, 1, 0, 0] : [0, 0, 1, 1];
  const st = stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  const body = 'M20 8C11.5 8 9.5 15.5 9.5 23.5c0 6-2.2 9-5.5 11.5h32c-3.3-2.5-5.5-5.5-5.5-11.5C30.5 15.5 28.5 8 20 8z';
  return `<svg viewBox="0 0 40 44"><defs><linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${st}</linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2b6"/><stop offset="1" stop-color="#a8803e"/></linearGradient></defs>
    <circle cx="20" cy="40" r="3" fill="url(#${id}g)"/>
    <path d="${body}" fill="url(#${id})"/><path d="${body}" fill="url(#${id}s)"/>
    <rect x="3" y="33.6" width="34" height="3.2" rx="1.6" fill="url(#${id})"/><rect x="3" y="33.6" width="34" height="3.2" rx="1.6" fill="#000" opacity=".25"/>
    <ellipse cx="15" cy="17" rx="2.6" ry="6" transform="rotate(18 15 17)" fill="#fff" opacity=".42"/>
    <circle cx="20" cy="5.2" r="3" fill="none" stroke="url(#${id}g)" stroke-width="1.8"/>
    <path class="ring" d="M20 5.5C9.5 5.5 7 14.5 7 23c0 5-1.8 8-5.5 10.6V38.5h37v-4.9C34.8 31 33 28 33 23c0-8.5-2.5-17.5-13-17.5z"/></svg>`;
}
function palSwatch(k) {
  const f = paletteOf({ ...cfg, palette: k }), P = PALETTES[k], sw = c => css(mix3(c[0], c[2], 0.25), 1.45);
  if (P.group === 'mix') return bellSvg([[0, sw(P.mix[0])], [0.5, sw(P.mix[0])], [0.5, sw(P.mix[1])], [1, sw(P.mix[1])]], 'd');
  if (P.group === 'grad') return bellSvg([[0, sw(f(0.05))], [0.5, sw(f(0.5))], [1, sw(f(0.95))]], 'v');
  return bellSvg([[0, css(f(0.5)[2], 1.05)], [1, sw(f(0.5))]], 'd');
}
for (const grp of ['solid', 'mix', 'grad']) { const el = $('#pal-' + grp);
  buttons(el, '', Object.entries(PALETTES).filter(([, v]) => v.group === grp).map(([k, v]) => [k, v.name, palSwatch(k)]), () => cfg.palette, k => { cfg.palette = k; dirty(); apply(); }); }
let palGrp = null; const showPal = () => { const k = palGrp || (PALETTES[cfg.palette] || PALETTES.pine).group; for (const q of ['solid', 'mix', 'grad', 'custom']) $('#pal-' + q).hidden = q !== k; return k; };
buttons($('#palSeg'), '', [['solid', '单色'], ['mix', '撞色'], ['grad', '渐变'], ['custom', '自己调']], showPal, k => { palGrp = k; if (k === 'custom' && cfg.palette !== 'custom') { custom(); cfg.palette = 'custom'; dirty(); apply(); } });
const custom = () => (cfg.custom = cfg.custom || { a: '#1f6b45', b: '#d8b46a', mode: 'grad' });
function colorIn(id, get, set) { const i = $('#' + id); i.addEventListener('input', () => { set(i.value); sync(); apply(); }); syncers.push(() => { i.value = get(); }); }
colorIn('cA', () => (cfg.custom || { a: '#1f6b45' }).a, v => { custom().a = v; cfg.palette = 'custom'; }); colorIn('cB', () => (cfg.custom || { b: '#d8b46a' }).b, v => { custom().b = v; cfg.palette = 'custom'; });
buttons($('#cMode'), 'chip', [['grad', '渐变'], ['mix', '撞色'], ['solid', '只用颜色一']], () => cfg.palette === 'custom' ? custom().mode : '', k => { custom().mode = k; cfg.palette = 'custom'; apply(); });
buttons($('#lightsets'), 'chip', Object.entries(LIGHT_SETS).map(([k, v]) => [k, v.name]), () => cfg.lights, k => { cfg.lights = k; dirty(); apply(); });
for (const k of ['nLights', 'snow', 'berries', 'turns', 'glow', 'topSize']) range(k, () => cfg[k], v => { cfg[k] = v; });
for (const k of ['twinkle', 'sparkle']) toggle(k, () => cfg[k], v => { cfg[k] = v; });

// 树顶
const IMG_ICON = '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/><path d="M17 2.5v5M14.5 5h5" stroke-linecap="round"/></svg>';
const topMetal = k => k !== cfg.top ? TOPPERS[k].metal : cfg.metal === 'custom' ? topColor(cfg) : cfg.metal, tops = $('#toppers');
buttons(tops, 'tile', Object.entries(TOPPERS).map(([k, v]) => [k, v.name, k === 'mine' ? IMG_ICON : k === 'none' ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6.500 17.500l11-11"/></svg>' : topperIcon(k, topMetal(k))]), () => cfg.top,
  k => { if (k === 'mine' && (!MINE.top || cfg.top === 'mine')) return pickImage('top'); cfg.top = k; if (TOPPERS[k].metal && cfg.metal !== 'custom') cfg.metal = TOPPERS[k].metal; dirty(); apply(); });
const swCss = c => css(c, 0.85);
buttons($('#metals'), '', Object.entries(METALS).map(([k, v]) => [k, v.name, `<i style="background:${k === 'natural' ? 'conic-gradient(#8a5a36,#c2263a,#eef2f6,#e9c46a,#8a5a36)' : css(v.c, 0.8)}"></i>`]), () => cfg.metal, k => { cfg.metal = k; dirty(); apply(); });
colorIn('topC', () => cfg.topC || DEFAULT.topC, v => { cfg.topC = v; cfg.metal = 'custom'; dirty(); });   // 自己挑一个颜色
$('#topC').addEventListener('click', () => { if (cfg.metal !== 'custom') { cfg.metal = 'custom'; sync(); apply(); } }); syncers.push(() => $('#topCWrap').classList.toggle('on', cfg.metal === 'custom'));
let icT = 0; syncers.push(() => { const b = tops.querySelector(`[data-k=${cfg.top}]`), m = cfg.metal === 'custom' ? cfg.topC : cfg.metal; if (!b || cfg.top === 'mine' && !MINE.top || cfg.top === 'none' || b.dataset.m === m) return; clearTimeout(icT); icT = setTimeout(() => { const c = b.querySelector('canvas'); if (!c) return; b.dataset.m = m; c.replaceWith(topperIcon(b.dataset.k, topMetal(b.dataset.k))); }, cfg.metal === 'custom' ? 120 : 0); });

// 树顶的模型一个个下载，先下正在用的；到了就换上真正的样子
const loading = {}; function needTop(k) { return loading[k] || (loading[k] = loadModel(k).then(() => {
  const b = tops.querySelector(`[data-k=${k}]`); b.querySelector('canvas').replaceWith(topperIcon(k, topMetal(k)));
  if (cfg.top === k) eng.setConfig(cfg);
}).catch(e => { console.warn(e); delete loading[k]; })); }
(async () => { const todo = Object.keys(TOPPERS).filter(k => TOPPERS[k].model); todo.sort((a, b) => (b === cfg.top) - (a === cfg.top)); for (const k of todo) { await needTop(k); await new Promise(r => setTimeout(r, 60)); } })();
syncers.push(() => { if (!modelReady(cfg.top)) needTop(cfg.top); });

// 装饰
const defC = k => DECOS[k].light ? 'warm' : DECOS[k].colors ? (DECOS[k].defaultColor || 'red') : '';
for (const k in DECOS) toolColor[k] = defC(k);
const toolsEl = $('#tools');
buttons(toolsEl, 'tile', [...Object.entries(DECOS).filter(([, v]) => !v.hide).map(([k, v]) => [k, v.name, k === 'mine' ? IMG_ICON : decoIcon(k, toolColor[k])]), ['erase', '取下', '<svg viewBox="0 0 24 24"><path d="M8.500 19.500h11M5.300 15.200l8.600-8.600a1.800 1.800 0 0 1 2.500 0l2.500 2.500a1.800 1.800 0 0 1 0 2.500l-6.600 6.600a3 3 0 0 1-2.100.900H9.600z"/><path d="M9.200 11.300l5 5"/></svg>']], () => tool,
  k => { if (k === 'mine' && (!MINE.deco || tool === 'mine')) return pickImage('deco'); tool = k; });
function colorRow(el, set, get, put) { el.innerHTML = ''; for (const [k, c] of Object.entries(set)) { const b = document.createElement('button'); b.dataset.k = k; b.setAttribute('aria-label', k); b.style.background = `radial-gradient(circle at 34% 30%,${css(c.map(v => v + 0.22), 1)},${css(c, 1.1)} 55%,${css(c, 0.55)})`; b.addEventListener('click', () => { put(k); sync(); }); el.append(b); } }
let rowKind = '';
syncers.push(() => { const T = DECOS[tool], kind = T && T.light ? 'light' : T && T.colors ? 'deco' : ''; $('#decoColorWrap').hidden = !kind; if (!kind) return;
  if (kind !== rowKind) { rowKind = kind; colorRow($('#decoColors'), kind === 'light' ? LIGHT_COLORS : DECO_COLORS, null, k => { toolColor[tool] = k; toolsEl.querySelector(`[data-k=${tool}] canvas`).replaceWith(decoIcon(tool, k)); }); }
  $$('#decoColors button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === toolColor[tool])); });
buttons($('#sizes'), 'chip', [['0.75', '小'], ['1', '中'], ['1.35', '大'], ['1.8', '特大']], () => String(toolSize), k => { toolSize = +k; });
$('#clearDeco').addEventListener('click', () => { if (!decos.length) return hint('树上还没有挂饰'); decos = []; dirty(); sync(); commitDecos(); hint('都取下来了，点左上角可以撤销'); });
$('#scatter').addEventListener('click', () => { if (tool === 'erase') { tool = 'ball'; sync(); } if (tool === 'mine' && !MINE.deco) return pickImage('deco');
  decos.push(...spread(decos, Array.from({ length: 12 }, () => ({ t: tool, c: toolColor[tool], s: toolSize * (0.9 + Math.random() * 0.2) })), cfg.shape, performance.now() / 1000)); buzz(); commitDecos(); });
buttons($('#garlands'), 'chip', Object.entries(GARLANDS).map(([k, v]) => [k, v.name]), () => cfg.garland, k => { cfg.garland = k; dirty(); apply(); });
colorRow($('#garColors'), DECO_COLORS, null, k => { cfg.garlandColor = k; dirty(); apply(); }); press($('#garColors'), () => cfg.garlandColor);
syncers.push(() => { $('#garWrap').hidden = cfg.garland === 'none'; $('#garColors').hidden = cfg.garland === 'lights'; });

// ---------- 背景 ----------
const B = () => cfg.bg, sh = v => css(v.map(x => 1 - Math.exp(-x * 1.25)), 1.25), bgCss = b => { const q = bgOf(b); return q.v ? `linear-gradient(${sh(q.c0)},${sh(q.c1)})` : `radial-gradient(circle at 50% 60%,${sh(q.c1)},${sh(q.c0)} 85%)`; };
buttons($('#bgs'), '', [['photo', '我的照片', `<i style="background-color:var(--raise2)">${IMG_ICON}</i>`], ['custom', '自选颜色', '<i></i>'], ...Object.entries(BGS).map(([k, v]) => [k, v.name, `<i style="background:${bgCss({ base: k })}"></i>`]), ['clear', '透明', '<i style="background:repeating-conic-gradient(#3a4340 0 25%,#262e2b 0 50%) 0 0/14px 14px"></i>']], () => eng.mode ? 'clear' : B().base, k => {
  if (k === 'photo' && (!eng.photo || (B().base === 'photo' && !eng.mode))) return pickImage('bg');
  eng.mode = k === 'clear' ? 1 : 0; stage.classList.toggle('clear', !!eng.mode); if (!eng.mode) { B().base = k; if (k === 'photo') photoMode(); } apply(); });
syncers.push(() => { const p = !eng.mode && B().base === 'photo', c = !eng.mode && B().base === 'custom'; $('#boxPhoto').hidden = !p; $('#boxCustom').hidden = !c; $('#bgs [data-k=custom] i').style.background = bgCss({ ...B(), base: 'custom' });
  $('#bAt').textContent = B().cm === 'v' ? '上面' : '四周'; $('#bBt').textContent = B().cm === 'v' ? '下面' : '中间'; $('#saveAllNote').textContent = p ? '树已经放进照片里，按照片原来的比例和清晰度' : '现在画面里的样子，高清'; });
colorIn('bA', () => B().ca, v => { B().ca = v; }); colorIn('bB', () => B().cb, v => { B().cb = v; });
buttons($('#bMode'), 'chip', [['v', '上下渐变'], ['r', '中间发亮']], () => B().cm, k => { B().cm = k; apply(); });
for (const k of ['snow', 'wind', 'glitter', 'stars', 'bokeh', 'bright', 'blur']) range('b-' + k, () => B()[k], v => { B()[k] = v; });
for (const k of ['meteor', 'shadow']) toggle('b-' + k, () => B()[k], v => { B()[k] = v; });
range('p-s', () => posOf().s, v => { posOf().s = v; syncPos(); }); syncers.push(syncPos);
function photoMode() { Object.assign(B(), { stars: 0, bokeh: 0, meteor: false }); setDrag('move'); eng.auto = false; }

// 预览：收起面板，整屏看树，并重播一次开场
function setPreview(on) { document.body.classList.toggle('preview', on); $('#preview').setAttribute('aria-label', on ? '退出预览' : '预览'); words(); eng.auto = on || (activeTab !== 'deco' && drag !== 'move'); if (on) eng.replay(); }
$('#preview').addEventListener('click', () => setPreview(!document.body.classList.contains('preview')));
addEventListener('keydown', e => { if (e.key === 'Escape') { if (document.body.classList.contains('gift')) { if (!guest) closeGift(); return; } if ($('#result').classList.contains('on')) $('#result').classList.remove('on'); else if (document.body.classList.contains('preview')) setPreview(false); } });
$('#replay').addEventListener('click', () => document.body.classList.contains('gift') ? openGift() : eng.replay());

// ---------- 保存 ----------
const busy = (t, v) => { $('#busy').classList.toggle('on', t != null); if (t != null) { $('#busyText').textContent = t; $('#busyBar').value = v || 0; } };
const tick = () => new Promise(r => setTimeout(r, 0)), big = phone.matches ? 2000 : 2800;
let res = null;
function done(blob, name) {   // 做好以后先给看一眼：手机可以长按图片保存，也可以直接分享出去
  busy(null); if (res) URL.revokeObjectURL(res.url); res = { blob, name, url: URL.createObjectURL(blob), file: new File([blob], name, { type: blob.type }) };
  const wx = /MicroMessenger/i.test(navigator.userAgent), vid = /^video/.test(blob.type), show = u => { $('#resImg').hidden = vid; $('#resVid').hidden = !vid; const q = $(vid ? '#resVid' : '#resImg'); q.src = u; if (vid) q.play().catch(() => { }); }; if (wx && !vid) { const f = new FileReader(); f.onload = () => show(f.result); f.readAsDataURL(blob); } else show(res.url);
  let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [res.file] })); } catch (e) { }
  $('#resShare').hidden = !can; $('#resSave').hidden = wx; $('#resNote').textContent = (wx ? (vid ? '微信里存不了视频：点右上角“…”，用浏览器打开这个网页再保存。' : '长按上面的图片，选“保存图片”。') : vid ? (phone.matches && can ? '点“分享”可以存到相册，或者直接发给别人。' : '') : phone.matches ? '点保存，或者长按图片存到相册。' : '') + `大小 ${(blob.size / 1048576).toFixed(1)} MB`; $('#result').classList.add('on');
}
$('#resClose').addEventListener('click', () => { $('#resVid').pause(); $('#result').classList.remove('on'); });
$('#resSave').addEventListener('click', () => { const a = document.createElement('a'); a.href = res.url; a.download = res.name; document.body.append(a); a.click(); a.remove(); });
$('#resShare').addEventListener('click', () => navigator.share({ files: [res.file] }).catch(() => { }));
const job = fn => async () => { try { await fn(); } catch (e) { console.error(e); busy(null); hint('这次没做成，可能是手机内存不够，关掉别的页面再试一次', 5000); } };
const toBlob = (f, w, h, type, q) => new Promise(r => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(f, w, h), 0, 0); c.toBlob(r, type, q); });
const still = () => [{ t: 50 + performance.now() / 1000 }];

$('#saveAll').addEventListener('click', job(async () => { busy('正在画高清图…', 0.4); await tick(); await tick(); const [w, h] = eng.exportSize(big, true); done(await toBlob(eng.renderOffscreen(w, h, still(), 0)[0], w, h, 'image/jpeg', 0.94), '我的圣诞树.jpg'); }));
$('#savePng').addEventListener('click', job(async () => { busy('正在画高清图…', 0.4); await tick(); await tick(); const [w, h] = eng.exportSize(big), c = TreeEngine.crop(eng.renderOffscreen(w, h, still()), w, h); done(await toBlob(c.frames[0], c.w, c.h, 'image/png'), '我的圣诞树-透明.png'); }));
async function frames(longSide, n, loop, mode) {
  const [w, h] = eng.exportSize(longSide, mode === 0), out = [];
  for (let i = 0; i < n; i += 6) { const b = []; for (let j = i; j < Math.min(n, i + 6); j++) b.push({ t: 60 + j / n * loop, loop }); out.push(...eng.renderOffscreen(w, h, b, mode)); busy(`正在画第 ${Math.min(n, i + 6)} / ${n} 帧`, Math.min(n, i + 6) / n * 0.6); await tick(); }
  return mode === 0 ? { frames: out, w, h } : TreeEngine.crop(out, w, h);
}
$('#saveApng').addEventListener('click', job(async () => { const n = 60, loop = 6, c = await frames(720, n, loop, 1); busy('正在压缩动图…', 0.7); await tick(); await tick(); done(new Blob([UPNG.encode(c.frames.map(f => f.buffer), c.w, c.h, 256, Array(n).fill(loop * 1000 / n))], { type: 'image/png' }), '我的圣诞树-透明动图.png'); }));
async function saveGif(withBg) {
  const n = 48, loop = 6, c = await frames(withBg ? 720 : 760, n, loop, withBg ? 0 : 2), gif = GIFEncoder();
  for (let i = 0; i < n; i++) { const f = c.frames[i], o = { delay: loop * 1000 / n };
    if (withBg) { o.palette = quantize(f, 256, { format: 'rgb565' }); gif.writeFrame(applyPalette(f, o.palette, 'rgb565'), c.w, c.h, o); }
    else { for (let p = 3; p < f.length; p += 4) f[p] = f[p] > 127 ? 255 : 0;   // GIF 只有透明和不透明两种
      const pal = o.palette = quantize(f, 256, { format: 'rgba4444', oneBitAlpha: true, clearAlpha: true, clearAlphaThreshold: 127 }), ti = pal.findIndex(p => p[3] === 0); gif.writeFrame(applyPalette(f, pal, 'rgba4444'), c.w, c.h, { ...o, transparent: ti >= 0, transparentIndex: Math.max(0, ti), dispose: 2 }); }
    if (i % 4 === 0) { busy('正在压缩 GIF…', 0.6 + 0.4 * i / n); await tick(); } }
  gif.finish(); done(new Blob([gif.bytes()], { type: 'image/gif' }), withBg ? '我的圣诞树.gif' : '我的圣诞树-透明.gif');
}
$('#saveGif').addEventListener('click', job(() => saveGif(false))); $('#saveGifBg').addEventListener('click', job(() => saveGif(true)));

// ---------- 配乐 ----------
let own = null;   // 自己选的音乐：{ url, blob, name, at }
const NOTE_ICON = $('#sound');
const songNow = () => gift.song === 'own' && !own ? 'wish' : gift.song;
function soundUi() { NOTE_ICON.setAttribute('aria-pressed', music.playing); NOTE_ICON.setAttribute('aria-label', music.playing ? '关掉音乐' : '放音乐'); }
const songGift = () => gift.song === 'own' ? 'wish' : gift.song;   // 对方能听到的那首
async function sound(on) { try { if (on) { if (own) own.at = gift.at || 0; const p = music.play(GB.contains('gift') ? songGift() : songNow(), own); soundUi(); await p; } else music.stop(); } catch (e) { console.warn(e); hint('音乐没能放出来，再点一次试试'); } soundUi(); }
NOTE_ICON.addEventListener('click', () => { if (!music.playing && gift.song === 'none') { gift.song = 'wish'; saveGift(); sync(); } sound(!music.playing); });
const saveGift = () => { if (!guest) try { localStorage.setItem('xmas-tree-gift', JSON.stringify(gift)); } catch (e) { } };
buttons($('#songs'), 'chip', [...Object.entries(music.SONGS).map(([k, v]) => [k, v.name]), ['own', '自己的音乐'], ['none', '不要音乐']], () => songNow(), k => {
  if (k === 'own' && (!own || gift.song === 'own')) return audioIn.click(); gift.song = k; saveGift(); sound(k !== 'none'); });
const audioIn = document.createElement('input'); audioIn.type = 'file'; audioIn.accept = 'audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac'; audioIn.hidden = true; document.body.append(audioIn);
const audioLen = url => new Promise((ok, no) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => ok(a.duration); a.onerror = () => no(new Error('audio')); a.src = url; });
async function useAudio(blob, name) { const url = URL.createObjectURL(blob), d = await audioLen(url); if (own) URL.revokeObjectURL(own.url); own = { url, blob, name, at: 0, d: isFinite(d) ? d : 240 }; $('#songAt').max = Math.max(1, Math.floor(own.d - 5)); $('#songName').textContent = name; }
audioIn.addEventListener('change', async () => { const f = audioIn.files[0]; audioIn.value = ''; if (!f) return; if (f.size > 40e6) return hint('这个文件太大了，换一个 40 MB 以内的');
  try { await useAudio(f, f.name); } catch (e) { return hint('这个音乐文件放不了，换成 MP3 或 M4A 试试', 4000); }
  gift.song = 'own'; gift.at = 0; saveGift(); sync(); sound(true); try { await db('readwrite', s => s.put({ blob: f, name: f.name }, 'music')); } catch (e) { hint('音乐能用，但没能存下来，刷新后要重新选', 4000); } });
range('songAt', () => gift.at || 0, v => { gift.at = v; saveGift(); }); $('#songAt').addEventListener('change', () => { if (gift.song === 'own') sound(true); });
syncers.push(() => { $('#ownBox').hidden = gift.song !== 'own' || !own; $('#ownNote').hidden = gift.song !== 'own'; $('#songAtT').textContent = `${Math.floor((gift.at || 0) / 60)}:${String(Math.floor((gift.at || 0) % 60)).padStart(2, '0')}`; });
$('#songAt').addEventListener('input', () => sync());

// ---------- 保存视频 ----------
let ratio = '9:16'; buttons($('#ratios'), 'chip', [['9:16', '竖屏'], ['1:1', '方形'], ['16:9', '横屏']], () => ratio, k => { ratio = k; });
let vidText = true; toggle('vidText', () => vidText, v => { vidText = v; });
syncers.push(() => { $('#ratios').hidden = !eng.mode && B().base === 'photo'; $('#vidText').hidden = !hasWords(); });

$('#saveVid').addEventListener('click', async () => {
  if (!window.MediaRecorder && !window.VideoEncoder) return hint('这个浏览器做不了视频，换 Chrome 或 Safari 打开试试', 5000);
  const was = music.playing; music.stop(0.1); soundUi(); if (songNow() !== 'none' && music.canSound) music.context(); busy('正在准备音乐…', 0); await tick();
  const mode = eng.mode; let begun = false;
  try {
    const { makeVideo } = await import('./video.js'), photo = !mode && B().base === 'photo', dur = 15, ev = v => Math.round(v / 2) * 2;
    let [w, h] = { '9:16': [1080, 1920], '1:1': [1080, 1080], '16:9': [1920, 1080] }[ratio]; if (photo) { const a = eng.photo.w / eng.photo.h; [w, h] = a < 1 ? [ev(Math.min(1080, 1920 * a)), ev(Math.min(1920, 1080 / a))] : [ev(Math.min(1920, 1080 * a)), ev(Math.min(1080, 1920 / a))]; }
    const say = vidText && hasWords(), cv2 = document.createElement('canvas'); cv2.width = w; cv2.height = h; const x = cv2.getContext('2d', { alpha: false });
    let C = null, rm = { b: 0, t: 0 }; if (say) { await ensure(gift.font, gift.msg + '—— ' + gift.from); C = cardOn(x, w, h); if (!photo) { rm = roomFor(C.h, h, h * 0.05); rm.b *= C.over; rm.t *= C.over; } }
    begun = true; eng.mode = 0; eng.beginFilm(w, h, rm.b, rm.t);
    const draw = t => { eng.film(t, 0.15 + t * 0.16); x.drawImage(eng.cv, 0, 0); if (C) C.draw(clamp((t - 6) / 1.5, 0, 1)); };
    const r = await makeVideo({ cv: cv2, w, h, dur, draw, song: songNow(), own: own && { ...own, at: gift.at || 0 }, force: window.__vid, onProgress: (k, live) => busy(live ? '正在录视频，别切走，大约 15 秒…' : '正在做视频…', k) });
    eng.endFilm(); eng.mode = mode; begun = false; done(r.blob, '我的圣诞树.' + r.ext);
  } catch (e) { console.error(e); if (begun) { eng.endFilm(); eng.mode = mode; } busy(null); hint(e.message === 'novideo' ? '这个浏览器做不了视频，换 Chrome 或 Safari 打开试试' : '视频没做成，关掉别的页面再试一次', 5000); if (was) sound(true); }
});

// ---------- 写给对方的话：图片、字体、大小、位置。画面上、送人时、视频里用同一套算法摆 ----------
let pic = null;   // 配的图片（画布）
const card = $('#card'), hasWords = () => !!(gift.msg.trim() || pic), unit = (W, H) => Math.min(W, H * 0.75), ramp = v => { v = clamp((v - 0.5) / 0.4, 0, 1); return v * v * (3 - 2 * v); };
const roomFor = (h, H, gap) => { const m = Math.min(H * 0.54, h + gap); return { b: m * ramp(gift.y), t: m * ramp(1 - gift.y) }; };   // 话在下面，树就往上让；在中间就叠在树上
const overTree = (x, w, W, H) => { const a = W / 2 - H * 0.3, b = W / 2 + H * 0.3; return ramp(0.5 + 0.4 * clamp((Math.min(x + w, b) - Math.max(x, a)) / (H * 0.2), 0, 1)); };   // 话放在树旁边、挡不到树，树就不用让
const margins = () => GB.contains('gift') ? { t: 66, b: 78 } : { t: 62, b: phone.matches ? 32 : 18 };
function fillCard() {
  const m = gift.msg.trim(), f = gift.from.trim(); $('#giftMsg').hidden = !m; $('#giftFrom').textContent = f ? `—— ${f}` : ''; $('#giftFrom').hidden = !f || !hasWords(); card.style.fontFamily = family(gift.font);
  const b = $('#cardPic'); b.hidden = !pic; if (pic && b.firstChild !== pic) b.replaceChildren(pic);
}
function placeCard() {
  const W = stage.clientWidth, H = stage.clientHeight, u = unit(W, H), g = margins(), px = 14; card.style.fontSize = u * 0.047 * gift.size * scaleOf(gift.font) + 'px';
  if (pic) { const k = u * 0.4 * gift.pic / Math.max(pic.width, pic.height); pic.style.width = pic.width * k + 'px'; pic.style.height = pic.height * k + 'px'; }
  { const fs = u * 0.047 * gift.size * scaleOf(gift.font), m = gift.msg.trim(); ruler.font = `${fs}px ${family(gift.font)}`; const t = m ? wrapText(ruler, m, Math.min(W * 0.86, fs * 22)).join('\n') : ''; if ($('#giftMsg').textContent !== t) $('#giftMsg').textContent = t; }
  card.style.width = ''; let tw = pic ? $('#cardPic').firstChild.offsetWidth : 0; for (const el of [$('#giftMsg'), $('#giftFrom')]) if (!el.hidden) { const r = document.createRange(); r.selectNodeContents(el); for (const q of r.getClientRects()) tw = Math.max(tw, q.width); } card.style.width = Math.ceil(tw) + 2 + 'px';   // 框贴着字
  const w = card.offsetWidth, h = card.offsetHeight; card.style.left = px + Math.max(0, W - w - px * 2) * gift.x + 'px'; card.style.top = g.t + (H - h - g.t - g.b) * gift.y + 'px'; return { h, H, g, over: overTree(card.offsetLeft, w, W, H) };
}
function room() {   // 告诉画树的部分上下要空多少
  const gm = GB.contains('gift'), on = GB.contains('words') || gm && hasWords(); let b = gm ? 70 : phone.matches && !GB.contains('preview') ? 18 : 0, t = 0;
  if (card.offsetParent) { const c = placeCard(); if (on && B().base !== 'photo') { const r = roomFor(c.h, c.H, 6); r.b *= c.over; r.t *= c.over; b = Math.max(b, r.b + c.g.b * ramp(gift.y) * c.over); t = r.t + c.g.t * ramp(1 - gift.y) * 0.8 * c.over; } }
  if (Math.abs((eng.inset || 0) - b) + Math.abs((eng.insetTop || 0) - t) > 0.5) { eng.inset = b; eng.insetTop = t; eng.fit(); }
}
let fontJob = 0;
function words() {   // 在“送人保存”这一页时，把写的话直接显示在画面上
  const on = activeTab === 'save' && hasWords() && !GB.contains('gift') && !GB.contains('preview'); if (!GB.contains('gift')) GB.toggle('words', on); fillCard(); room(); if (!on) return;
  const id = ++fontJob; ensure(gift.font, gift.msg + '—— ' + gift.from).then(() => { if (id === fontJob) room(); });
}
// 直接拖画面上的话
{ let d = null; card.addEventListener('pointerdown', e => { if (guest || !(GB.contains('words') || GB.contains('gift'))) return; e.stopPropagation(); e.preventDefault(); card.setPointerCapture(e.pointerId); d = { x: e.clientX - card.offsetLeft, y: e.clientY - card.offsetTop }; card.classList.add('drag'); });
  card.addEventListener('pointermove', e => { if (!d) return; const W = stage.clientWidth, H = stage.clientHeight, g = margins(), fx = W - card.offsetWidth - 28, fy = H - card.offsetHeight - g.t - g.b; if (fx > 4) { gift.x = clamp((e.clientX - d.x - 14) / fx, 0, 1); if (Math.abs(gift.x - 0.5) < 0.05) gift.x = 0.5; } if (fy > 4) gift.y = clamp((e.clientY - d.y - g.t) / fy, 0, 1); room(); });
  const end = () => { if (!d) return; d = null; card.classList.remove('drag'); saveGift(); sync(); }; card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end); }
// 分行：尽量在逗号、句号后面断开，每行差不多长，不留孤零零一个字
function wrapText(x, text, max) {
  const W = s => x.measureText(s.trimEnd()).width, pack = (tk, w) => { const out = []; let l = ''; for (const t of tk) { if (l && W(l + t) > w && !/^[，。！？、；：）》”’~]/.test(t)) { out.push(l.trimEnd()); l = ''; } l += t; } out.push(l.trimEnd()); return out; };
  return text.split('\n').flatMap(para => { if (!para || W(para) <= max) return [para];
    const cl = para.match(/[^，。！？；：,!?;]+[，。！？；：,!?;”’）]*\s?|[，。！？；：,!?;]+/gu) || [para], tk = cl.every(c => W(c) <= max) ? cl : para.match(/[A-Za-z0-9'’.,!?-]+ ?|[\s\S]/gu);
    const n = pack(tk, max).length; let a = max / 3, b = max; for (let i = 0; i < 10; i++) { const c = (a + b) / 2, q = pack(tk, c); if (q.length > n || q.some(l => W(l) > c + 1)) a = c; else b = c; } return pack(tk, b); });
}
const ruler = document.createElement('canvas').getContext('2d');
// 视频里照着同样的规则画
function cardOn(x, W, H) {
  const u = unit(W, H), fs = u * 0.047 * gift.size * scaleOf(gift.font), lh = 1.6, F = family(gift.font), max = Math.min(W * 0.86, fs * 22), m = gift.msg.trim(), f = gift.from.trim(), font = s => { x.font = `${s}px ${F}`; };
  font(fs); const L = m ? wrapText(x, m, max) : [];
  let tw = Math.max(0, ...L.map(l => x.measureText(l).width)); font(fs * 0.8); const sig = f ? '—— ' + f : ''; if (sig) tw = Math.max(tw, x.measureText(sig).width);
  let pw = 0, ph = 0; const bd = u * 0.012; if (pic) { const k = u * 0.4 * gift.pic / Math.max(pic.width, pic.height); pw = pic.width * k + bd * 2; ph = pic.height * k + bd * 2; }
  const gap = pic && (m || sig) ? fs * 0.7 : 0, h = ph + gap + L.length * fs * lh + (sig ? fs * 1.55 : 0), w = Math.max(tw, pw), mx = W * 0.036, my = H * 0.05, cx = mx + Math.max(0, W - w - mx * 2) * gift.x + w / 2, top = my + Math.max(0, H - h - my * 2) * gift.y;
  return { h: h + my, over: overTree(cx - w / 2, w, W, H), draw(a) { if (a <= 0) return; x.save(); x.globalAlpha = a; x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = fs * 0.55; let y = top; if (pic) { x.fillStyle = '#f7f3ea'; x.fillRect(cx - pw / 2, y, pw, ph); x.shadowBlur = 0; x.drawImage(pic, cx - pw / 2 + bd, y + bd, pw - bd * 2, ph - bd * 2); x.shadowBlur = fs * 0.55; y += ph + gap; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f3e9d2'; font(fs); for (const l of L) { x.fillText(l, cx, y + fs * lh / 2); y += fs * lh; } if (sig) { font(fs * 0.8); x.fillStyle = '#d5c8a8'; x.fillText(sig, cx, y + fs * 0.85); } x.restore(); } };
}
range('g-size', () => gift.size, v => { gift.size = v; saveGift(); words(); }); range('g-pic', () => gift.pic, v => { gift.pic = v; saveGift(); words(); });
buttons($('#g-pos'), 'chip', [['0', '上面'], ['0.5', '中间'], ['1', '下面']], () => String(gift.y), k => { gift.y = +k; gift.x = 0.5; saveGift(); words(); });
for (const [name, ids] of GROUPS) { const h = document.createElement('h4'), g = document.createElement('div'), F = ids.map(id => FONTS.find(f => f.id === id)); h.textContent = name; g.className = 'fonts' + (F[0].en ? ' en' : ''); $('#fonts').append(h, g);
  buttons(g, 'font', F.map(f => [f.id, f.en ? 'Merry Christmas' : '圣诞快乐']), () => gift.font, k => { gift.font = k; saveGift(); words(); }); F.forEach((f, i) => g.children[i].classList.toggle('trad', f.trad)); }
$$('.font span').forEach(s => { s.parentNode.setAttribute('aria-label', FONTS.find(f => f.id === s.parentNode.dataset.k).name); s.style.fontSize = Math.min(1.4, scaleOf(s.parentNode.dataset.k)) + 'em'; s.style.fontFamily = `"P-${s.parentNode.dataset.k}",${family('song')}`; });
let prevJob = null; $('nav [data-tab=save]').addEventListener('click', () => { prevJob = prevJob || previews(); prevJob.then(fitFonts); });
// 每款字宽窄差很多：按格子的宽度缩放，正好写得下
function fitFonts() { $$('.font').forEach(b => { const s = b.firstChild; if (!b.clientWidth) return; s.style.fontSize = '20px'; s.style.fontSize = Math.min(20 * (b.clientWidth - 24) / s.offsetWidth, 21 * Math.min(1.4, scaleOf(b.dataset.k))) + 'px'; }); }
addEventListener('resize', fitFonts);
function picUi() { $('#picRow').hidden = !pic; $('#addPic').textContent = pic ? '换一张图片' : '加一张图片'; $('#delPic').hidden = !pic; $('#picNote').hidden = !pic; sync(); words(); }
$('#addPic').addEventListener('click', () => pickImage('card')); $('#delPic').addEventListener('click', () => { pic = null; picUi(); db('readwrite', s => s.delete('card')).catch(() => { }); });
async function restorePic() { try { const b = await db('readonly', s => s.get('card')); if (b && !guest) { pic = toCanvas(await loadImg(b), 1200); picUi(); } } catch (e) { console.warn(e); } }

// ---------- 送人 ----------
const SITE = /github\.io$|^localhost$|^127\./.test(location.hostname) ? location.origin + location.pathname : 'https://iaiyyyu.github.io/christmas/';
const link = () => SITE + '#' + encodeLink(cfg, decos, { to: gift.to.trim(), msg: gift.msg.trim(), from: gift.from.trim(), song: songGift(), font: gift.font, size: gift.size, x: gift.x, y: gift.y });
for (const k of ['to', 'msg', 'from']) { const i = $('#g-' + k); i.addEventListener('input', () => { gift[k] = i.value; saveGift(); $('#vidText').hidden = !hasWords(); words(); }); syncers.push(() => { if (document.activeElement !== i) i.value = gift[k]; }); }
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { } const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(a); a.focus(); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } a.remove(); return ok; }
$('#share').addEventListener('click', async () => { const u = link(), lost = cfg.top === 'mine' || cfg.bg.base === 'photo' || decos.some(d => d.t === 'mine') || !!pic; $('#linkBox').hidden = false; $('#linkBox').value = u; const ok = await copy(u);
  hint(!ok ? '没能自动复制，长按下面的链接复制' : lost ? '链接已复制。你导入的图片放不进链接，对方看到的会是换掉后的样子' : '链接已复制，发给 TA 就行', lost ? 6000 : 3200); });
$('#linkBox').addEventListener('focus', e => e.target.select());
$('#shareSys').hidden = !(navigator.share && matchMedia('(pointer:coarse)').matches); $('#shareSys').addEventListener('click', () => navigator.share({ title: gift.to.trim() ? `给${gift.to.trim()}的圣诞树` : '一棵圣诞树', url: link() }).catch(() => { }));
$('#tryGift').addEventListener('click', () => enterGift());

let giftT = [];
const later = (f, ms) => giftT.push(setTimeout(f, ms));
function enterGift() {
  GB.toggle('guest', guest); giftT.forEach(clearTimeout); giftT = []; music.stop(0.2); soundUi(); GB.add('preview', 'gift', 'sealed'); GB.remove('said', 'words');
  const t = gift.to.trim(), el = $('#giftTo'); el.textContent = t ? `给 ${t}` : 'Merry Christmas'; el.classList.toggle('en', !t); el.style.fontFamily = t ? family(gift.font) : ''; fillCard();
  el.style.visibility = 'hidden'; const show = () => { el.style.visibility = ''; }; Promise.race([Promise.all([t ? ensure(gift.font, '给 ' + t) : document.fonts.load('40px Cover', 'Merry').catch(() => { }), ensure(gift.font, gift.msg + '—— ' + gift.from)]), new Promise(r => setTimeout(r, 2500))]).then(show, show); ensure(gift.font, gift.msg + '—— ' + gift.from).then(() => { if (GB.contains('gift')) room(); });
  $('#giftOwn').textContent = guest ? '我也种一棵' : '返回，继续改'; eng.auto = true; eng.fixE = 0; onSize(); if (songGift() !== 'none' && music.canSound) music.songBuffer(songGift()).catch(() => { });
}
function openGift() { giftT.forEach(clearTimeout); giftT = []; GB.remove('sealed', 'said'); eng.fixE = null; eng.rot = 0.4; eng.vel = 0.09; eng.replay(); if (!music.playing && songGift() !== 'none') sound(true); later(() => GB.add('said'), 6500); }
function closeGift() { giftT.forEach(clearTimeout); giftT = []; music.stop(); soundUi(); eng.fixE = null; GB.remove('gift', 'sealed', 'said'); setPreview(false); words(); eng.e0 = eng.es0 = performance.now() - 20000; onSize(); }
$('#giftOpen').addEventListener('click', openGift);
$('#giftOwn').addEventListener('click', () => {
  if (!guest) return closeGift(); guest = false; pic = null; restorePic(); history.replaceState(null, '', location.pathname + location.search); gift = clone(NOGIFT); try { gift = { ...gift, ...JSON.parse(localStorage.getItem('xmas-tree-gift') || '{}') }; } catch (e) { }
  let mine = false; try { const s = localStorage.getItem(KEY); mine = !!s && unpack(JSON.parse(s)); } catch (e) { } if (!mine) { cfg = clone(DEFAULT); applyTheme('classic'); cfg.theme = 'classic'; } if (cfg.bg.base === 'photo' && !eng.photo) cfg.bg.base = 'night';
  closeGift(); eng.setConfig(cfg); eng.setDecos(decos); sync(); last = JSON.stringify(pack()); eng.replay(); hint(mine ? '这是你上次种的树，接着改' : '从这棵开始，改成你喜欢的样子', 4000); });
addEventListener('hashchange', () => { if (location.hash.length > 5) location.reload(); });

// ---------- 导入自己的图片（存在自己的浏览器里，不会上传） ----------
const db = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('xmas-tree', 1); o.onupgradeneeded = () => o.result.createObjectStore('img'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('img', mode), r = fn(t.objectStore('img')); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => no(t.error); }; });
const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.accept = 'image/*'; fileIn.hidden = true; document.body.append(fileIn);
let pickFor = 'top'; function pickImage(slot) { pickFor = slot; fileIn.value = ''; fileIn.click(); }
const loadImg = blob => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); }; i.src = u; });
const toCanvas = (img, max) => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; if (max > 1000) x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c; };
function thumb(slot, c) {
  if (slot === 'bg') { const i = $('#bgs [data-k=photo] i'); i.textContent = ''; i.style.backgroundImage = `url(${toCanvas(c, 220).toDataURL('image/jpeg', 0.8)})`; return; }
  const t = slot === 'top' ? topperIcon('mine', topMetal('mine')) : decoIcon('mine'); (slot === 'top' ? tops : toolsEl).querySelector('[data-k=mine]').querySelector('svg,canvas').replaceWith(t);
}
function useImage(slot, c, fresh) {
  if (slot === 'top') { setMine('top', c); if (fresh || cfg.top === 'mine') { cfg.top = 'mine'; if (fresh) cfg.metal = 'natural'; cfg.topImg = Date.now(); apply(); } }
  else if (slot === 'deco') { setMine('deco', c); if (fresh) tool = 'mine'; eng.dc.clear(); eng.buildDecos(); }
  else { eng.setPhoto(c); if (fresh || cfg.wantPhoto) { eng.mode = 0; stage.classList.remove('clear'); B().base = 'photo'; if (fresh) { photoMode(); cfg.pos = { x: 0, y: 0, s: 1 }; } delete cfg.wantPhoto; apply(); } }
  thumb(slot, c); sync();
}
fileIn.addEventListener('change', async () => {
  const f = fileIn.files[0], slot = pickFor; if (!f) return;
  if (slot === 'card') { try { pic = toCanvas(await loadImg(f), 1200); picUi(); hint('图片放好了，可以直接在画面上拖位置'); } catch (e) { return hint('这张图片打不开，换一张试试'); }
    try { const b = await new Promise(r => pic.toBlob(r, 'image/jpeg', 0.9)); await db('readwrite', s => s.put(b, 'card')); } catch (e) { hint('图片能用，但没能存下来，刷新后要重新加', 4200); } return; }
  if (slot !== 'bg') { hint('正在把图片变成粒子…', 8000); await new Promise(r => setTimeout(r, 60)); }
  try { const img = await loadImg(f), c = slot === 'bg' ? toCanvas(img, big) : prepareImage(img); useImage(slot, c, true);
    hint({ top: '已经放到树顶，再点一下可以换一张', deco: '选好了，点树上的位置挂上去', bg: '拖着树放到想要的位置，两指捏合改大小' }[slot], 4200);
    const b = await new Promise(r => c.toBlob(r, slot === 'bg' ? 'image/jpeg' : 'image/png', 0.92)); await db('readwrite', s => s.put(b, slot)); }
  catch (e) { hint(e.message === 'img' || e.message === 'empty' ? '这张图片打不开，换一张试试' : '图片能用，但没能存下来，刷新后要重新导入', 4200); }
});
(async () => { let old = {}; try { old = JSON.parse(localStorage.getItem('xmas-tree-img-v1') || '{}'); } catch (e) { }
  for (const slot of ['top', 'deco', 'bg']) try { let b = await db('readonly', s => s.get(slot)); if (!b && old[slot]) b = await (await fetch(old[slot])).blob(); if (b) { const img = await loadImg(b); useImage(slot, slot === 'bg' ? toCanvas(img, big) : prepareImage(img), false); }; } catch (e) { console.warn(e); }
  if (cfg.wantPhoto) { delete cfg.wantPhoto; apply(); }
  if (!guest) await restorePic();
  try { const m = await db('readonly', s => s.get('music')); if (m) { await useAudio(m.blob, m.name); sync(); } } catch (e) { console.warn(e); }
})();

sync(); last = JSON.stringify(pack()); $('#undo').disabled = true;
if (guest) enterGift(); else { GB.remove('preview', 'gift', 'sealed'); onSize(); if (badLink) hint('这个链接不完整，可能复制时少了一段，请对方重新发一次', 7000); }
window.__eng = eng; window.__cfg = () => cfg; window.__link = link;
