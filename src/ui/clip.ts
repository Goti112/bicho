import type { Rig } from '../core/rig';
import type { WorldId } from '../core/worlds';
import type { Skin } from '../view/palettes';
import { Renderer } from '../view/renderer';
import { drawLabels } from '../view/labels';
import { metres, Stage } from '../view/stage';
import { mp4, type Sample } from './mp4';
import { Sound } from './sound';

export interface Take { rig: Rig; world: WorldId; skin: Skin; name: string; first: Float32Array; best: Float32Array; herd: Float32Array[]; gens: number }
const W = 360, H = 640, K = 2, FPS = 60, INTRO = 3, RACE = 10, END = 1.6, TOTAL = INTRO + RACE + END, FONT = '"Fredoka Variable", sans-serif';
const setup = (codec: string): VideoEncoderConfig => ({ codec, width: W * K, height: H * K, framerate: FPS, bitrate: 5_500_000, latencyMode: 'realtime', avc: { format: 'avc' } }); // sin fotogramas reordenados
let known: Promise<VideoEncoderConfig | null> | null = null;
/** H.264, que es lo que abre cualquier móvil; null si este navegador no sabe hacerlo. */
export const support = () => known ??= (async () => {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of ['avc1.4D4020', 'avc1.42E020']) try { if ((await VideoEncoder.isConfigSupported(setup(codec))).supported) return setup(codec); } catch { /* el siguiente */ }
  return null;
})();

/** Vídeo vertical: cómo empezó y cómo corre ahora. Se hace aquí mismo, fotograma a fotograma: sale fluido aunque el equipo sea lento. */
export class Clip {
  private readonly gl = document.createElement('canvas'); private renderer: Renderer | null = null; private run = 0; private readonly mute = new Sound(true);
  constructor(private readonly view: HTMLCanvasElement) { view.width = W * K; view.height = H * K; }

  /** Devuelve el vídeo, o null si se cancela. */
  async record(t: Take, progress: (part: number) => void): Promise<Blob | null> {
    const config = await support(), run = ++this.run; if (!config) return null; await document.fonts.load(`650 30px ${FONT}`);
    const r = this.renderer ??= new Renderer(this.gl), g = this.view.getContext('2d')!; r.resize(W, H, K); r.setWorld(t.world);
    const quiet = () => { /* los textos del vídeo son otros */ }, scene = (mind: Float32Array, gens: number, herd: Float32Array[]) => {
      const s = new Stage(t.rig, t.world, { best: { genes: mind }, ready: true, gen: 0, sample: () => herd }, t.skin, { mind, first: t.first, gens, record: 0 }, this.mute, quiet); s.shot = { wide: 3.7, floor: 0.76 }; s.next(); return s;
    };
    const before = scene(t.first, 0, []); for (let i = 0; i < 30; i++) before.update(1 / FPS); // arranca ya en marcha: el primer fotograma hace de miniatura
    let now: Stage | null = null, at = 0;
    const draw = (time: number) => {
      const s = now ?? before, labels = s.draw(r, time); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.gl, 0, 0, W * K, H * K); g.setTransform(K, 0, 0, K, 0, 0);
      drawLabels(g, labels.filter(l => l.text !== 'récord'), s, W, H);
      const text = (v: string, y: number, size: number, color = '#f2fffb') => { g.font = `650 ${size}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size / 5; g.strokeStyle = '#04141b90'; g.strokeText(v, W / 2, y); g.fillStyle = color; g.fillText(v, W / 2, y); };
      text(t.name, 62, 30); text(now ? `Generación ${t.gens.toLocaleString('es-ES')}` : 'Recién nacido', 90, 17, '#ffd45e'); text(`${metres(s.x)} m`, 158, 60);
      if (at > INTRO + RACE) text('en 10 segundos', 186, 18);
    };
    const samples: Sample[] = []; let avcC: Uint8Array | null = null, broken = false;
    const encoder = new VideoEncoder({ error: () => { broken = true; }, output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description; if (d && !avcC) avcC = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); samples.push({ data, key: chunk.type === 'key' });
    } });
    const rest = () => new Promise(r => setTimeout(r, 0));
    try {
      encoder.configure(config); let pause = performance.now();
      for (let i = 0; i < TOTAL * FPS; i++) {
        at = i / FPS; if (!now && at >= INTRO) now = scene(t.best, t.gens, t.herd);
        if (at < INTRO + RACE + 1.2) (now ?? before).update(1 / FPS); draw(at);
        const shot = new VideoFrame(this.view, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(shot, { keyFrame: i % 120 === 0 }); shot.close();
        while (encoder.encodeQueueSize > 6 && !broken && run === this.run) await rest();
        if (performance.now() - pause > 14) { progress(at / TOTAL); await rest(); pause = performance.now(); } // que se vea avanzar y se pueda cancelar
        if (broken || run !== this.run) return null;
      }
      await encoder.flush(); progress(1); return broken || !avcC || run !== this.run ? null : new Blob([mp4(samples, avcC, W * K, H * K, FPS)], { type: 'video/mp4' });
    } finally { if (encoder.state !== 'closed') encoder.close(); }
  }
  cancel() { this.run++; }
}
