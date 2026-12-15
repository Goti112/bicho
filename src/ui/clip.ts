import type { Rig } from '../core/rig';
import type { WorldId } from '../core/worlds';
import type { Skin } from '../view/palettes';
import { Renderer } from '../view/renderer';
import { drawLabels } from '../view/labels';
import { metres, Stage } from '../view/stage';
import { mp4, type Audio, type Sample } from './mp4';
import { Tape } from './sound';

export interface Take { rig: Rig; world: WorldId; skin: Skin; name: string; first: Float32Array; best: Float32Array; herd: Float32Array[]; gens: number }
const W = 360, H = 640, K = 2, INTRO = 3, RACE = 10, END = 1.6, TOTAL = INTRO + RACE + END, FONT = '"Fredoka Variable", sans-serif';
const setup = (codec: string): VideoEncoderConfig => ({ codec, width: W * K, height: H * K, framerate: codec.startsWith('avc1') ? 60 : 30, bitrate: 5_500_000, latencyMode: 'realtime', ...(codec.startsWith('avc1') ? { avc: { format: 'avc' as const } } : {}) }); // sin fotogramas reordenados
/** Hay navegadores que dicen que saben y luego no: se codifican un par de fotogramas de verdad. */
async function works(config: VideoEncoderConfig): Promise<boolean> {
  let made = 0, bad = false; const encoder = new VideoEncoder({ output: () => { made++; }, error: () => { bad = true; } });
  try {
    encoder.configure(config); const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; c.getContext('2d')!.fillRect(0, 0, 9, 9);
    for (let i = 0; i < 2; i++) { const f = new VideoFrame(c, { timestamp: i * 16667 }); encoder.encode(f, { keyFrame: !i }); f.close(); }
    await encoder.flush(); return !bad && made === 2;
  } catch { return false; } finally { if (encoder.state !== 'closed') encoder.close(); }
}
let known: Promise<VideoEncoderConfig | null> | null = null;
/** H.264, que lo abre cualquier móvil; si no se puede, VP9; null si este navegador no sabe hacer ninguno. */
export const support = () => known ??= (async () => {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of ['avc1.4D4020', 'avc1.42E020', 'vp09.00.40.08']) if (await works(setup(codec))) return setup(codec);
  return null;
})();

/** AAC, que suena en todas partes; donde no lo hay (Chrome en Linux), Opus. null si no se puede: el vídeo sale mudo. */
async function press(tape: Tape): Promise<Audio | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const pcm = await tape.develop(), rate = tape.rate;
  for (const kind of ['aac', 'opus'] as const) {
    const packets: Uint8Array[] = []; let card: Uint8Array | null = null, bad = false, frame = 0;
    const encoder = new AudioEncoder({ error: () => { bad = true; }, output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description; if (d && !card) card = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); packets.push(data); frame ||= Math.round((chunk.duration ?? 0) * rate / 1e6);
    } });
    try {
      encoder.configure({ codec: kind === 'aac' ? 'mp4a.40.2' : 'opus', sampleRate: rate, numberOfChannels: 1, bitrate: 96000 });
      for (let i = 0; i < pcm.length; i += 9600) { const data = pcm.slice(i, i + 9600), a = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfChannels: 1, numberOfFrames: data.length, timestamp: Math.round(i * 1e6 / rate), data }); encoder.encode(a); a.close(); }
      await encoder.flush(); const c = card as Uint8Array | null; if (bad || !c || !packets.length || (kind === 'opus' && c.length < 19)) continue;
      return { packets, kind, card: c, rate, frame: kind === 'aac' ? 1024 : frame || 960, skip: kind === 'opus' ? c[10] | c[11] << 8 : 0 };
    } catch { /* se prueba el siguiente */ } finally { if (encoder.state !== 'closed') encoder.close(); }
  }
  return null;
}

/** Vídeo vertical: cómo empezó y cómo corre ahora. Se hace aquí mismo, fotograma a fotograma: sale fluido aunque el equipo sea lento. */
export class Clip {
  private gl = document.createElement('canvas'); private renderer: Renderer | null = null; private run = 0;
  constructor(private readonly view: HTMLCanvasElement) { view.width = W * K; view.height = H * K; }

  /** Devuelve el vídeo, o null si se cancela. */
  async record(t: Take, progress: (part: number) => void): Promise<Blob | null> {
    const config = await support(), run = ++this.run; if (!config) return null; const FPS = config.framerate!; // VP9 cuesta el doble de codificar: va a 30
    await document.fonts.load(`650 30px ${FONT}`); const tape = new Tape(TOTAL); tape.muted = true;
    if (this.renderer && this.gl.getContext('webgl2')?.isContextLost()) { this.gl = document.createElement('canvas'); this.renderer = null; }
    const r = this.renderer ??= new Renderer(this.gl), g = this.view.getContext('2d')!; r.resize(W, H, K); r.setWorld(t.world);
    const quiet = () => { /* los textos del vídeo son otros */ }, scene = (mind: Float32Array, gens: number, herd: Float32Array[]) => {
      const s = new Stage(t.rig, t.world, { best: { genes: mind }, ready: true, gen: 0, sample: () => herd }, t.skin, { mind, first: t.first, gens, record: 0 }, tape, quiet); s.shot = { wide: 3.7, floor: 0.76 }; s.next(); return s;
    };
    const before = scene(t.first, 0, []); for (let i = 0; i < 30; i++) before.update(1 / FPS); // arranca ya en marcha: el primer fotograma hace de miniatura
    tape.muted = false; let ended = false;
    let now: Stage | null = null, at = 0;
    const draw = (time: number) => {
      const s = now ?? before, labels = s.draw(r, time); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.gl, 0, 0, W * K, H * K); g.setTransform(K, 0, 0, K, 0, 0);
      drawLabels(g, labels.filter(l => l.text !== 'récord'), s, W, H);
      const text = (v: string, y: number, size: number, color = '#f2fffb') => { g.font = `650 ${size}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size / 5; g.strokeStyle = '#04141b90'; g.strokeText(v, W / 2, y); g.fillStyle = color; g.fillText(v, W / 2, y); };
      text(t.name, 62, 30); text(now ? `Generación ${t.gens.toLocaleString('es-ES')}` : 'Recién nacido', 90, 17, '#ffd45e'); text(`${metres(s.x)} m`, 158, 60);
      if (at > INTRO + RACE) text('en 10 segundos', 186, 18);
    };
    const samples: Sample[] = []; let avcC: Uint8Array | null = null, broken = false; const h264 = config.codec.startsWith('avc1');
    const encoder = new VideoEncoder({ error: () => { broken = true; }, output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description; if (d && !avcC) avcC = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); samples.push({ data, key: chunk.type === 'key' });
    } });
    const rest = () => new Promise(r => setTimeout(r, 0));
    try {
      encoder.configure(config); let pause = performance.now();
      for (let i = 0; i < TOTAL * FPS; i++) {
        at = tape.at = i / FPS; if (!now && at >= INTRO) now = scene(t.best, t.gens, t.herd);
        if (!ended && at >= INTRO + RACE) { ended = true; tape.record(); }
        if (at < INTRO + RACE + 1.2) (now ?? before).update(1 / FPS); draw(at);
        const shot = new VideoFrame(this.view, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(shot, { keyFrame: i % 120 === 0 }); shot.close();
        while (encoder.encodeQueueSize > 6 && !broken && run === this.run) await rest();
        if (performance.now() - pause > 14) { progress(at / TOTAL); await rest(); pause = performance.now(); } // que se vea avanzar y se pueda cancelar
        if (broken || run !== this.run) return null;
      }
      await encoder.flush(); const audio = await press(tape).catch(() => null); progress(1); return broken || (h264 && !avcC) || run !== this.run ? null : new Blob([mp4(samples, h264 ? avcC : null, W * K, H * K, FPS, audio)], { type: 'video/mp4' });
    } finally { if (encoder.state !== 'closed') encoder.close(); }
  }
  cancel() { this.run++; }
}
