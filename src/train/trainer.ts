import type { Report, Start, ToWorker } from './worker';

export interface Champion { genes: Float32Array; fitness: number; distance: number; gen: number }

const STUCK = 70, REST = 220; // avisar de que no mejora; dejar de gastar batería

/** Varios grupos evolucionan por separado, cada uno en su hilo, y de vez en cuando el mejor visita a los demás. */
export class Trainer {
  gen = 0; tries = 0; best: Champion | null = null; history: number[] = [];
  /** Marcas de cada intento, por generación (una muestra, para dibujar la nube). */
  readonly cloud: number[][] = [];
  /** Cada vez que alguien se puso en cabeza, para poder volver a verlo correr. */
  readonly champions: Champion[] = [];
  asleep = false; private step = -1e9; private lastGain = 0; private wanted = true;
  private workers: Worker[] = []; private last: (Report | undefined)[] = [];

  constructor(start: Omit<Start, 'size'>, pastTries = 0) {
    this.tries = pastTries;
    const cores = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches;
    const count = Math.max(1, Math.min(touch ? 3 : 8, cores - 2));
    for (let i = 0; i < count; i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Report>) => this.receive(i, e.data);
      this.workers.push(w);
      this.send(w, { start: { ...start, size: touch ? 32 : 48 } });
    }
  }
  private send(w: Worker, m: ToWorker) { w.postMessage(m); }
  /** Todos los grupos han terminado al menos una generación. */
  get ready() { return this.workers.length > 0 && this.last.filter(Boolean).length === this.workers.length; }

  private receive(i: number, r: Report) {
    if (!this.workers.length) return; // ya se paró: resultado de un entrenamiento anterior
    this.last[i] = r; this.tries += r.size; this.gen = Math.max(this.gen, r.gen);
    if (!this.best || r.fitness > this.best.fitness) {
      this.best = { genes: r.genes, fitness: r.fitness, distance: r.distance, gen: this.gen };
      if (this.champions.at(-1)?.gen === this.gen) this.champions.pop();
      this.champions.push(this.best);
    }
    if (this.best.fitness > this.step + 0.1 + 0.04 * Math.abs(this.step)) { this.step = this.best.fitness; this.lastGain = this.gen; }
    if (this.idle >= REST && !this.asleep) { this.asleep = true; this.apply(); }
    if (r.gen % 12 === 0 && this.best.genes !== r.genes) this.send(this.workers[i], { migrant: this.best.genes });
    if (r.distances) { const g = this.cloud[r.gen - 1] ??= []; for (let k = i % 4; k < r.distances.length && g.length < 60; k += 4) g.push(r.distances[k]); }
    if (this.history.length < this.gen) this.history.push(this.best.distance); else this.history[this.history.length - 1] = this.best.distance;
  }
  sample(n: number): Float32Array[] {
    const each = Math.ceil(n / Math.max(1, this.workers.length));
    return this.last.flatMap(r => r ? r.sample.slice(0, each) : []).slice(0, n);
  }
  /** Generaciones seguidas sin mejorar de forma apreciable. */
  get idle() { return this.gen - this.lastGain; }
  get stuck() { return this.idle >= STUCK; }
  private apply() { for (const w of this.workers) this.send(w, { run: this.wanted && !this.asleep }); }
  run(on: boolean) { this.wanted = on; this.apply(); }
  wake() { this.asleep = false; this.lastGain = this.gen; this.apply(); }
  stop() { for (const w of this.workers) w.terminate(); this.workers = []; }
}
