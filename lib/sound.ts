"use client";
// Âm báo "ting ting" bằng Web Audio (không cần file mp3).
// Trình duyệt chỉ cho phát âm thanh sau khi người dùng đã chạm vào trang,
// nên ta "mở khoá" AudioContext ở lần chạm đầu tiên.
import { haptic } from "./haptic";
let ctx: AudioContext | null = null;

let speechUnlocked = false;

export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctx && AC) ctx = new AC();
    if (ctx?.state === "suspended") ctx.resume();
  } catch {}
  // iPhone chỉ cho đọc giọng nói sau khi đã "nói" một lần trong cú chạm của người dùng
  try {
    if (!speechUnlocked && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      speechSynthesis.speak(u);
      speechUnlocked = true;
    }
  } catch {}
}

type AudioSessionNav = { audioSession?: { type: string } };
/** Safari: "playback" = vẫn kêu khi iPhone gạt sang chế độ im lặng. Chỉ bật lúc báo đơn để không làm dừng nhạc của khách. */
export function loudMode(on: boolean) {
  try {
    const s = (navigator as unknown as AudioSessionNav).audioSession;
    if (s) s.type = on ? "playback" : "auto";
  } catch {}
}

/** Đọc to một câu bằng giọng tiếng Việt của máy */
export function announce(text: string) {
  try {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "vi-VN";
    const vi = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("vi"));
    if (vi) u.voice = vi;
    u.rate = 0.95;
    u.volume = 1;
    speechSynthesis.speak(u);
  } catch {}
}

export function stopAnnounce() {
  try { speechSynthesis.cancel(); } catch {}
}

export function chime() {
  try {
    unlockAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    [880, 1175, 1568].forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = t0 + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
    haptic([200, 100, 200]);
  } catch {}
}

/** Âm thanh đã được trình duyệt cho phép chưa (cần 1 lần chạm vào trang) */
export function audioReady(): boolean {
  return !!ctx && ctx.state === "running";
}

function tones(list: { f: number; at: number; dur: number; type?: OscillatorType; vol?: number }[]) {
  try {
    unlockAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (const n of list) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = n.type ?? "sine";
      o.frequency.value = n.f;
      const t = t0 + n.at;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(n.vol ?? 0.3, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + n.dur + 0.05);
    }
  } catch {}
}

/** "Bíp" khi quét mã đúng */
export const beep = () => tones([{ f: 1760, at: 0, dur: 0.12, type: "square", vol: 0.18 }]);

/** Âm báo lỗi (mã sai / đơn đã xác nhận) */
export const buzz = () =>
  tones([
    { f: 196, at: 0, dur: 0.18, type: "sawtooth", vol: 0.22 },
    { f: 165, at: 0.2, dur: 0.28, type: "sawtooth", vol: 0.22 },
  ]);

/** Chuông báo bếp có đơn mới (ding-dong 2 lần) */
export const bell = () =>
  tones([
    { f: 1318, at: 0, dur: 0.5, vol: 0.35 }, { f: 988, at: 0.32, dur: 0.7, vol: 0.35 },
    { f: 1318, at: 1.0, dur: 0.5, vol: 0.35 }, { f: 988, at: 1.32, dur: 0.7, vol: 0.35 },
  ]);

// ---------- Giọng đọc tiếng Việt thu sẵn (public/voice, tạo bằng scripts/gen_voice_vi.py) ----------
// Ghép "Đơn số" + chữ cái + số + "của bạn đã xong…" → không phụ thuộc giọng có trên điện thoại.
const voiceCache = new Map<string, Promise<AudioBuffer>>();
function clip(name: string): Promise<AudioBuffer> {
  if (!voiceCache.has(name)) {
    const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
    voiceCache.set(name, fetch(`${base}/voice/${name}.mp3`)
      .then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); })
      .then((b) => new Promise<AudioBuffer>((ok, bad) => ctx!.decodeAudioData(b, ok, bad))));
    voiceCache.get(name)!.catch(() => voiceCache.delete(name));
  }
  return voiceCache.get(name)!;
}

function clipsFor(code: string | null | undefined): string[] {
  const m = (code ?? "").toUpperCase().match(/^([A-H])0*(\d{1,2})$/);
  if (!m || +m[2] < 1) return ["generic"];
  return ["pre", `l${m[1]}`, `n${+m[2]}`, "post"];
}

/** Tải trước các đoạn giọng của một đơn (gọi khi đơn đang chờ) */
export function preloadOrderVoice(code: string | null | undefined) {
  unlockAudio();
  if (!ctx) return;
  clipsFor(code).forEach((n) => clip(n).catch(() => {}));
}

/** Đọc to "Đơn số A ba của bạn đã xong. Mời bạn ra quầy nhận món." */
export async function speakOrder(code: string | null | undefined) {
  try {
    unlockAudio();
    if (!ctx) throw new Error("no audio");
    const bufs = await Promise.all(clipsFor(code).map(clip));
    let t = ctx.currentTime + 0.05;
    for (const b of bufs) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = 1;
      src.buffer = b;
      src.connect(g).connect(ctx.destination);
      src.start(t);
      t += b.duration + 0.08;
    }
  } catch {
    // không tải được file → dùng giọng có sẵn của máy
    const no = code ?? "";
    announce(`Đơn ${no.split("").join(" ")} của bạn đã xong. Mời bạn ra quầy nhận món.`);
  }
}
