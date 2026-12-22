// 保存成视频。能逐帧编码的浏览器直接出 MP4（不丢帧）；不能的就现场录一遍。
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
import * as music from './music.js';
export const FPS = 30;

async function codecs(w, h, sound) {
  if (!window.VideoEncoder || !window.VideoFrame) return null; let v = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028']) { const c = { codec, width: w, height: h, bitrate: 9e6, framerate: FPS }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { v = c; break; } } catch (e) { } }
  if (!v) return null; if (!sound) return { v };
  if (!window.AudioEncoder) return null; const a = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 };
  try { if ((await AudioEncoder.isConfigSupported(a)).supported) return { v, a }; } catch (e) { } return null;
}

// draw(秒) 把那一刻画到画布 cv 上；返回 { blob, ext }
export async function makeVideo({ cv, w, h, dur, draw, song, own, onProgress, force }) {
  const snd = song !== 'none' ? await music.clip(song, own, dur) : null, C = force === 'live' ? null : force || await codecs(w, h, !!snd);
  if (C) return offline({ cv, w, h, dur, draw, snd, C, onProgress });
  if (!window.MediaRecorder || !cv.captureStream) throw new Error('novideo');
  return live({ cv, dur, draw, snd, onProgress });
}
async function offline({ cv, w, h, dur, draw, snd, C, onProgress }) {
  const target = new ArrayBufferTarget(), mux = new Muxer({ target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: C.mv || 'avc', width: w, height: h, frameRate: FPS }, ...(snd ? { audio: { codec: C.ma || 'aac', numberOfChannels: 2, sampleRate: 48000 } } : {}) });
  let err = null; const bad = e => { err = err || e; }, ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: bad }); ve.configure(C.v);
  const n = Math.round(dur * FPS);
  try {
    for (let i = 0; i < n; i++) { if (err) throw err; draw(i / FPS); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(f, { keyFrame: i % (FPS * 2) === 0 }); f.close();
      while (ve.encodeQueueSize > 4 && !err) await new Promise(r => setTimeout(r, 4)); if (i % 3 === 0) { onProgress(i / n); await new Promise(r => setTimeout(r, 0)); } }
    await ve.flush();
    if (snd) { const ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: bad }); ae.configure(C.a); const L = snd.getChannelData(0), R = snd.getChannelData(1), K = 4800;
      for (let i = 0; i < L.length; i += K) { const m = Math.min(K, L.length - i), d = new Float32Array(m * 2); d.set(L.subarray(i, i + m), 0); d.set(R.subarray(i, i + m), m); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); ae.encode(a); a.close(); }
      await ae.flush(); ae.close(); }
    if (err) throw err; mux.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  } finally { try { ve.close(); } catch (e) { } }
}
async function live({ cv, dur, draw, snd, onProgress }) {
  const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
  const st = cv.captureStream(FPS); let src = null; if (snd) { const ctx = music.context(), d = ctx.createMediaStreamDestination(); src = ctx.createBufferSource(); src.buffer = snd; src.connect(d); d.stream.getAudioTracks().forEach(t => st.addTrack(t)); }
  const rec = new MediaRecorder(st, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 9e6, audioBitsPerSecond: 160000 }), parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
  draw(0); await new Promise((ok, no) => { rec.onstop = ok; rec.onerror = e => no(e.error || new Error('rec')); rec.start(1000); if (src) src.start(); const t0 = performance.now();
    const step = () => { const t = (performance.now() - t0) / 1000; if (t >= dur) { rec.stop(); return; } draw(t); onProgress(t / dur, true); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  st.getTracks().forEach(t => t.stop()); const ty = (rec.mimeType || type || 'video/webm').split(';')[0]; if (!parts.length) throw new Error('novideo'); return { blob: new Blob(parts, { type: ty }), ext: /mp4/.test(ty) ? 'mp4' : 'webm' };
}
