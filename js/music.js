// 配乐：曲子是没有版权问题的传统圣诞歌，用八音盒音色合成（render），预先录好放在 audio/ 里；读不到文件时就当场合成。
const SR = 44100;
const W1 = 'D4 1 G4 1 G4 .5 A4 .5 G4 .5 F#4 .5 E4 1 E4 1 E4 1 A4 1 A4 .5 B4 .5 A4 .5 G4 .5 F#4 1 D4 1 D4 1 B4 1 B4 .5 C5 .5 B4 .5 A4 .5 G4 1 E4 1 D4 .5 D4 .5 E4 1 A4 1 F#4 1 G4 2 ';
const W2 = 'D4 1 G4 1 G4 1 G4 1 F#4 2 F#4 1 G4 1 F#4 1 E4 1 D4 2 A4 1 B4 1 A4 1 G4 1 D5 1 D4 1 D4 .5 D4 .5 E4 1 A4 1 F#4 1 G4 2 ';
const WC1 = 'G C A7 D B7 Em C:1,D7:2 G ', WC2 = 'G D A7 D G G C:1,D7:2 G ';
const JV = 'D4 1 B4 1 A4 1 G4 1 D4 3 D4 .5 D4 .5 D4 1 B4 1 A4 1 G4 1 E4 4 E4 1 C5 1 B4 1 A4 1 F#4 4 D5 1 D5 1 C5 1 A4 1 B4 4 D4 1 B4 1 A4 1 G4 1 D4 4 D4 1 B4 1 A4 1 G4 1 E4 3 E4 1 E4 1 C5 1 B4 1 A4 1 D5 1 D5 1 D5 1 D5 1 E5 1 D5 1 C5 1 A4 1 G4 2 D5 2 ';
const JC = 'B4 1 B4 1 B4 2 B4 1 B4 1 B4 2 B4 1 D5 1 G4 1.5 A4 .5 B4 4 C5 1 C5 1 C5 1.5 C5 .5 C5 1 B4 1 B4 1 B4 .5 B4 .5 B4 1 A4 1 A4 1 B4 1 A4 2 D5 2 B4 1 B4 1 B4 2 B4 1 B4 1 B4 2 B4 1 D5 1 G4 1.5 A4 .5 B4 4 C5 1 C5 1 C5 1.5 C5 .5 C5 1 B4 1 B4 1 B4 .5 B4 .5 D5 1 D5 1 C5 1 A4 1 G4 4 ';
const SN = 'G4 1.5 A4 .5 G4 1 E4 3 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 B4 3 C5 2 C5 1 G4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 F5 1.5 D5 .5 B4 1 C5 3 E5 3 C5 1 G4 1 E4 1 G4 1.5 F4 .5 D4 1 C4 6 ';
export const SONGS = {
  wish: { name: 'We Wish You', bpm: 148, beat: 3, up: 1, tune: [W1, W1, W2, W1], ch: WC1 + WC1 + WC2 + WC1, hi: [1, 2], bells: 0.5 },
  jingle: { name: 'Jingle Bells', bpm: 184, beat: 4, up: 0, tune: [JV, JC], ch: 'G G G C Am D D7 G G G G C Am D D7 G G G G G C G A7 D G G G G C G D7 G ', hi: [1], bells: 1 },
  silent: { name: '平安夜', bpm: 92, beat: 3, up: 0, tune: [SN], ch: 'C C C C G7 G7 C C F F C C F F C C G7 G7 C C C G7 C C ', hi: [], bells: 0 },
};
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = s => { const m = s.match(/([A-G])(#?)(\d)/); return NOTE[m[1]] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1); };
const chord = s => { const m = s.match(/^([A-G])(#?)(m?)(7?)/), r = NOTE[m[1]] + (m[2] ? 1 : 0); return { r, t: [0, m[3] ? 3 : 4, 7].map(v => r + v), c: m[4] ? r + 10 : null }; };
const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, Ctx = window.AudioContext || window.webkitAudioContext;
export const canSound = !!(Off && Ctx);

function boxNote() {   // 八音盒的一个音（C5）：几个分音，越高的越快消失，开头有一点拨片的脆响
  const n = SR * 2.6 | 0, b = new AudioBuffer({ length: n, sampleRate: SR, numberOfChannels: 1 }), d = b.getChannelData(0), f = 523.25;
  for (const [k, a, t] of [[1, 1, 0.75], [2.003, 0.28, 0.42], [3.01, 0.16, 0.2], [5.42, 0.13, 0.09], [8.9, 0.05, 0.04]]) { const w = Math.PI * 2 * f * k / SR; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i) * Math.exp(-i / SR / t); }
  for (let i = 0; i < 60; i++) d[i] *= i / 60; for (let i = 0; i < 4000; i++) d[n - 1 - i] *= i / 4000; return b;
}
function hall(ctx) { const n = SR * 2.2 | 0, b = ctx.createBuffer(2, n, SR); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * 0.45; d[i] = l * Math.exp(-i / SR * 2.6); } } return b; }

const cache = {};
export function songBuffer(k) { return cache[k] || (cache[k] = load(k).catch(() => render(SONGS[k])).catch(e => { delete cache[k]; throw e; })); }
const secs = S => S.ch.trim().split(' ').length * S.beat * 60 / S.bpm;
async function load(k) {   // 文件比一遍曲子多录了半秒，从里面取正好一遍，循环时听不出接缝
  const r = await fetch(new URL(`../audio/${k}.mp3`, import.meta.url)); if (!r.ok) throw new Error('song'); const a = await r.arrayBuffer(), o = new Off(2, 1, SR), b = await new Promise((ok, no) => { const p = o.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); });
  const n = Math.round(secs(SONGS[k]) * b.sampleRate), t = Math.round(0.03 * b.sampleRate); if (b.length < n + t) throw new Error('song'); const q = o.createBuffer(b.numberOfChannels, n, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) q.getChannelData(c).set(b.getChannelData(c).subarray(t, t + n)); return q;
}
async function render(S) {
  const q = 60 / S.bpm, beats = S.ch.trim().split(' ').length * S.beat, L = beats * q, tail = 3.2, ctx = new Off(2, Math.ceil((L + tail) * SR), SR);
  const out = ctx.createGain(), wet = ctx.createGain(), cv = ctx.createConvolver(), lp = ctx.createBiquadFilter(); cv.buffer = hall(ctx); wet.gain.value = 0.5; lp.frequency.value = 7500; lp.connect(out); lp.connect(wet); wet.connect(cv); cv.connect(out); out.connect(ctx.destination);
  const box = boxNote(), nz = ctx.createBuffer(1, SR * 0.2 | 0, SR); { const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / SR * 34); }
  const hit = (m, t, g, pan = 0) => { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = box; s.playbackRate.value = 2 ** ((m - 72) / 12); v.gain.value = g; s.connect(v); if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; v.connect(p); p.connect(lp); } else v.connect(lp); s.start(Math.max(0, t + (Math.random() - 0.5) * 0.012)); };
  const at = b => ((b % beats) + beats) % beats * q;   // 弱起的那一拍放到末尾，循环时正好接上
  let b = -S.up; S.tune.forEach((s, part) => { const a = s.trim().split(/\s+/); for (let i = 0; i < a.length; i += 2) { const m = midi(a[i]) + 12, len = +a[i + 1], strong = Math.abs(b % S.beat) < 0.01; hit(m, at(b), strong ? 0.5 : 0.4, 0.1); if (S.hi.includes(part)) hit(m + 12, at(b), 0.13, -0.25); b += len; } });
  S.ch.trim().split(' ').forEach((bar, i) => { let o = 0; for (const part of bar.split(',')) { const [nm, l] = part.split(':'), len = l ? +l : S.beat, C = chord(nm), t = at(i * S.beat + o);
      hit(36 + C.r + (C.r < 5 ? 12 : 0), t, 0.42, 0); const tones = [...C.t, C.c ?? C.t[0] + 12].map(v => v + 48 + (v < 3 ? 12 : 0));
      const seq = S.beat === 3 ? [null, 1, 2, 3, 2, 1] : [null, 1, 2, 1, 3, 1, 2, 1]; for (let e = 1; e < len * 2; e++) hit(tones[seq[(e + (len < S.beat ? 0 : 0)) % seq.length] || 0], t + e * q / 2, 0.13, e % 2 ? -0.35 : 0.35);
      for (const v of C.t) for (const dt of [-4, 4]) { const os = ctx.createOscillator(), g = ctx.createGain(); os.type = 'triangle'; os.frequency.value = 440 * 2 ** ((v + 60 - 69) / 12); os.detune.value = dt; const e = t + len * q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.018, t + 0.35); g.gain.setValueAtTime(0.018, Math.max(t + 0.36, e - 0.1)); g.gain.linearRampToValueAtTime(0, e + 0.4); os.connect(g); g.connect(lp); os.start(t); os.stop(e + 0.45); }
      o += len; }
    if (S.bells) for (let e = 0; e < S.beat; e++) { const s = ctx.createBufferSource(), g = ctx.createGain(), h = ctx.createBiquadFilter(); s.buffer = nz; h.type = 'highpass'; h.frequency.value = 6500; g.gain.value = 0.055 * S.bells * (e ? 0.6 : 1); s.connect(h); h.connect(g); g.connect(out); s.start(at(i * S.beat + e)); } });
  const r = await new Promise((ok, no) => { ctx.oncomplete = e => ok(e.renderedBuffer); const p = ctx.startRendering(); if (p && p.catch) p.catch(no); });
  const n = Math.round(L * SR), res = ctx.createBuffer(2, n, SR); let pk = 0;   // 余音叠回开头，循环没有接缝
  for (let c = 0; c < 2; c++) { const s = r.getChannelData(c), d = res.getChannelData(c); d.set(s.subarray(0, n)); for (let i = n; i < s.length; i++) d[i - n] += s[i]; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); }
  for (let c = 0; c < 2; c++) { const d = res.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= 0.82 / pk; } return res;
}

// 播放：own = { url, blob, at }，自己选的音乐直接用播放器放，不整首解码
let ctx = null, src = null, gain = null, el = null, want = 0; export let playing = false;
export const context = () => { if (!ctx) { ctx = new Ctx(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } } if (ctx.state !== 'running') ctx.resume().catch(() => { }); return ctx; };
export async function play(k, own) {   // 要在点击里调用，浏览器才让出声
  stop(0.15); if (k === 'none' || !canSound) return; const id = ++want; playing = true;
  if (k === 'own' && own) { el = el || new Audio(); el.src = own.url; el.loop = true; el.volume = 1; const go = () => { try { el.currentTime = own.at || 0; } catch (e) { } }; el.readyState ? go() : el.addEventListener('loadedmetadata', go, { once: true }); try { await el.play(); } catch (e) { playing = false; throw e; } return; }
  const c = context(), buf = await songBuffer(SONGS[k] ? k : 'wish'); if (id !== want || !playing) return;
  src = c.createBufferSource(); gain = c.createGain(); src.buffer = buf; src.loop = true; gain.gain.setValueAtTime(0, c.currentTime); gain.gain.linearRampToValueAtTime(0.85, c.currentTime + 0.5); src.connect(gain); gain.connect(c.destination); src.start();
}
export function stop(fade = 0.4) { playing = false; want++; if (el) el.pause(); if (src) { const s = src, g = gain, t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + 0.05); src = null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ctx && playing) ctx.suspend(); if (el && playing) el.pause(); } else if (playing) { if (src) ctx.resume(); else if (el) el.play().catch(() => { }); } });

// 视频用的一小段：从头开始，最后淡出
export async function clip(k, own, dur, sr = 48000) {
  if (k === 'none' || !canSound) return null; let b, at = 0;
  if (k === 'own' && own) { const a = await own.blob.arrayBuffer(); b = await new Promise((ok, no) => { const p = context().decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); }); at = Math.min(own.at || 0, Math.max(0, b.duration - 1)); } else b = await songBuffer(SONGS[k] ? k : 'wish');
  const o = new Off(2, Math.ceil(dur * sr), sr), s = o.createBufferSource(), g = o.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(0.9, 0); g.gain.setValueAtTime(0.9, dur - 1.6); g.gain.linearRampToValueAtTime(0, dur - 0.05); s.connect(g); g.connect(o.destination); s.start(0, at);
  return new Promise((ok, no) => { o.oncomplete = e => ok(e.renderedBuffer); const p = o.startRendering(); if (p && p.catch) p.catch(no); });
}
