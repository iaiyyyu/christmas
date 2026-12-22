// 字体：中文字体很大，切成一百来块接在一个文件里，只取这句话用到的那几块。
// 顺序写进了分享链接，不能改；新字体加在最后面。
export const FONTS = [
  ['song', '思源宋体'], ['fang', '朱雀仿宋'], ['xiaowei', '站酷小薇'], ['hei', '思源黑体'], ['wenkai', '霞鹜文楷'], ['mashan', '马善政楷书'], ['longcang', '龙藏行楷'], ['zhimang', '志莽行书'], ['liujian', '刘建毛草'], ['yozai', '悠哉手写'], ['xiaolai', '小赖手写'], ['kuaile', '站酷快乐'],
  ['nothing', 'Nothing You', 1], ['vibes', 'Great Vibes', 1], ['allura', 'Allura', 1], ['paris', 'Parisienne', 1], ['sacra', 'Sacramento', 1], ['dancing', 'Dancing', 1], ['apple', 'Homemade', 1], ['caveat', 'Caveat', 1],
  ['chenyu', '辰宇落雁体', 0, 'pt'], ['baku', '莫大毛笔', 0, 'pt'], ['jpiao', '清松飘逸', 0, 'p'], ['jsui', '清松随性', 0, 'p'], ['jxiu', '清松秀气', 0, 'p'], ['jyuan', '清松圆润', 0, 'p'], ['jxing', '清松行楷', 0, 'pt'], ['nani', '何某手写', 0, 'p'], ['dymon', '呆萌手写', 0, 'p'], ['huokai', '寒蝉活楷'],
  ['zuoye', '快去写作业'], ['qiuqie', '晓声通秋茄', 0, 'p'], ['youqu', '游趣体'], ['qiushui', '秋水书体'], ['marker', '霞鹜漫黑'], ['naikai', '内海字体', 0, 'p'],
  ['xima', '喜脉喜欢体', 0, 'd'], ['huiting', '慧庭手写体'], ['t851', '851 手写杂字体'], ['yingbi', '猫啃硬笔'], ['louhen', '一粟漏痕', 0, 'p'],
].map(([id, name, en, m = '']) => ({ id, name, en: !!en, trad: m.includes('t'), pun: m.includes('p'), dash: m.includes('d') }));   // t：写出来是繁体；p：标点借用文楷的（原来的标点在格子正中间，简体里看着别扭）
// 选字体时显示哪些、怎么分组。没列出来的旧字体照样能用，以前发出去的链接不会变样
export const GROUPS = [
  ['手写', ['xima', 'huiting', 't851', 'jsui', 'yingbi', 'louhen', 'zuoye', 'youqu', 'dymon', 'chenyu', 'jxing']],
  ['标准', ['song', 'wenkai']],
  ['英文，中文会用文楷', ['nothing', 'vibes', 'allura', 'paris', 'sacra', 'dancing', 'apple', 'caveat']],
];
// 有的字体天生偏小，放大一点，换字体时看起来才一样大
const BIG = { zhimang: 1.15, liujian: 1.2, longcang: 1.15, mashan: 1.06, nothing: 1.1, vibes: 1.35, allura: 1.4, paris: 1.15, sacra: 1.45, dancing: 1.18, caveat: 1.28, chenyu: 1.22, jsui: 1.08, jxiu: 1.05, jxing: 1.05, dymon: 1.08, xima: 1.38, huiting: 1.12 };
export const scaleOf = id => BIG[id] || 1;
const byId = Object.fromEntries(FONTS.map(f => [f.id, f])), SYS = '"Songti SC","Noto Serif SC","Source Han Serif SC","STSong","SimSun",serif';
export const fontOf = id => byId[id] ? id : 'song';
export const family = id => { const f = byId[fontOf(id)]; return f.en || f.pun || f.dash ? `"F-${f.id}","F-wenkai",${SYS}` : `"F-${f.id}",${SYS}`; };
const url = f => new URL('../fonts/' + f, import.meta.url), got = {}, whole = {};
let D = null; const data = () => D || (D = import('./fontdata.js').then(m => { const at = new Map(); m.SLICES.forEach((s, i) => { for (const c of s) at.set(c, i); }); const off = {}; for (const k in m.SIZES) { let a = 0; off[k] = m.SIZES[k].map(n => [a, a += n]); } return { ...m, at, off }; }).catch(e => { D = null; throw e; }));
async function piece(id, a, b) {
  if (whole[id]) return (await whole[id]).slice(a, b);
  const r = await fetch(url(id + '.bin'), { headers: { Range: `bytes=${a}-${b - 1}` } }); if (!r.ok) throw new Error('font'); const p = r.arrayBuffer();
  if (r.status === 206) return p; whole[id] = whole[id] || p; return (await p).slice(a, b);   // 有的服务器不支持只取一段，那就整个下载一次
}
const add = async (fam, src, o) => { const f = new FontFace(fam, src, o); await f.load(); document.fonts.add(f); };
const once = (k, fn) => got[k] || (got[k] = fn().catch(e => { delete got[k]; throw e; }));
// 保证这段文字要用的字都下载好；下载不了就用系统自带的字，不报错
export async function ensure(id, text) {
  id = fontOf(id); if (!window.FontFace || !text) return true;
  try {
    if (byId[id].en) { const jobs = [once(id, () => add('F-' + id, `url(${url(id + '.woff2')})`))]; if (/[^\x00-\xff‘’“”…—]/.test(text)) jobs.push(ensure('wenkai', text)); await Promise.all(jobs); return true; }
    if (byId[id].dash && /[—‘’]/.test(text)) await ensure('wenkai', '—');   // 这款没有破折号和单引号
    const PU = byId[id].pun && text.match(/[，。！？、；：（）《》…—·]/g); if (PU) await ensure('wenkai', PU.join(''));
    const d = await data(), need = new Set(); for (const c of text) { if (PU && '，。！？、；：'.includes(c)) continue; const i = d.at.get(c); if (i != null) need.add(i); }
    const one = i => once(id + i, async () => { const [a, b] = d.off[id][i]; if (b > a) await add('F-' + id, await piece(id, a, b), { unicodeRange: [...d.SLICES[i]].map(c => 'U+' + c.codePointAt(0).toString(16)).join(',') }); });
    const L = [...need]; if (L.length) await one(L[0]); await Promise.all(L.slice(1).map(one)); return true;
  } catch (e) { console.warn(e); return false; }
}
export async function previews() { const P = (await import('./fontprev.js')).default; await Promise.all(Object.keys(P).map(k => once('p-' + k, () => add('P-' + k, Uint8Array.from(atob(P[k]), c => c.charCodeAt(0)))).catch(() => { }))); }
