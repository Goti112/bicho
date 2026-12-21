import type { WorldId } from '../core/worlds';

/** Sonidos generados al vuelo: sin archivos que descargar. */
export class Sound {
  protected ctx: BaseAudioContext | null = null; protected out!: GainNode; private lastStep = -1;
  constructor(public muted: boolean) {}
  /** Segundos en los que suena lo que se pida ahora, o null si no puede sonar. */
  protected now(): number | null { return this.ctx?.state === 'running' ? this.ctx.currentTime : null; }
  protected plug(ctx: BaseAudioContext) { this.ctx = ctx; const soft = ctx.createDynamicsCompressor(); this.out = ctx.createGain(); this.out.gain.value = 0.32; this.out.connect(soft).connect(ctx.destination); }
  private get live() { return this.ctx as AudioContext | null; }
  /** Los navegadores solo dejan sonar después de un clic. */
  wake() {
    if (this.muted) return;
    if (!this.ctx) try { this.plug(new AudioContext()); } catch { return; }
    if (this.live?.state !== 'running') this.live?.resume().catch(() => { /* al próximo toque */ });
  }
  toggle() { this.muted = !this.muted; if (this.muted) void this.live?.suspend(); else this.wake(); return this.muted; }
  rest(hidden: boolean) { if (hidden) void this.live?.suspend(); else if (!this.muted) this.live?.resume().catch(() => { /* Safari pide un toque: ver wake */ }); }
  private note(type: OscillatorType, from: number, to: number, volume: number, length: number, delay = 0) {
    const c = this.ctx, start = this.now(); if (!c || this.muted || start === null) return;
    const t = start + delay, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + length + 0.02);
  }
  step(force: number, world: WorldId) {
    const now = this.now(); if (now === null || (this.lastStep >= 0 && now - this.lastStep < 0.07)) return; this.lastStep = now;
    const v = Math.min(0.5, 0.08 + force * 9), r = 0.9 + Math.random() * 0.25;
    if (world === 'hielo') { this.note('sine', 1500 * r, 900 * r, v * 0.22, 0.12); this.note('sine', 210 * r, 90, v * 0.7, 0.09); }
    else if (world === 'luna') this.note('sine', 120 * r, 45, v, 0.2);
    else { this.note('sine', 190 * r, 62, v, 0.11); this.note('sine', 380 * r, 820 * r, v * 0.16, 0.07, 0.03); }
  }
  /** Una nota por trazo, subiendo: dibujar suena a que algo va tomando forma. */
  stroke(n: number) { const f = 294 * Math.pow(2, [0, 2, 4, 7, 9][n % 5] / 12 + Math.floor(n / 5) % 2); this.note('sine', f, f * 1.03, 0.22, 0.22); }
  push(speed: number) { const v = Math.min(0.5, 0.2 + speed * 0.05); this.note('triangle', 260, 70, v, 0.16); this.note('sine', 520, 1100, v * 0.4, 0.12, 0.02); }
  born() { [330, 440, 660].forEach((f, i) => this.note('sine', f, f * 1.25, 0.3, 0.16, i * 0.09)); }
  record() { [523, 659, 784, 1047].forEach((f, i) => this.note('triangle', f, f, 0.3, i === 3 ? 0.5 : 0.16, i * 0.09)); }
}

/** Los mismos sonidos apuntados en una cinta, cada uno en el segundo del vídeo que le toca. */
export class Tape extends Sound {
  at = 0;
  constructor(seconds: number, readonly rate = 48000) { super(false); this.plug(new OfflineAudioContext(1, Math.ceil(seconds * rate), rate)); }
  protected now() { return this.at; }
  wake() { /* no suena por los altavoces */ }
  async develop(): Promise<Float32Array<ArrayBuffer>> { return (await (this.ctx as OfflineAudioContext).startRendering()).getChannelData(0); }
}
