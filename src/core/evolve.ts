import type { Rig } from './rig';
import { Sim } from './sim';
import type { World } from './worlds';

export const TRAIN_SECONDS = 10;
export interface Score { fitness: number; distance: number; fallen: boolean }
/** Un antepasado. `kind`: al azar, venía de otra sesión, cambió unos genes o mezcla los de dos; `changed`, genes distintos de los de su antecesor; `mate`, lo que corría el otro. */
export interface Kin { gen: number; group: number; kind: 'azar' | 'guardado' | 'cambio' | 'cruce'; changed: number; mate: number | null; distance: number; genes: Float32Array; /** Antepasados que no se guardaron entre el anterior y este. */ gap?: number }
/** Eslabón de la familia. Sin `me`, es alguien que vino de otro grupo: `from` dice qué campeón era. */
interface Link { me: Kin | null; up: Link | null; from: number }
export interface Being extends Score { genes: Float32Array; sigma: number; link: Link }
/** De quién viene, del más antiguo al más nuevo, hasta su origen o hasta el visitante `from`. */
export function lineage(o: Being): { line: Kin[]; from: number } {
  const line: Kin[] = []; let k: Link | null = o.link, from = -1; for (; k; k = k.up) { if (k.me) line.push(k.me); from = k.from; }
  return { line: line.reverse(), from };
}
export type Rng = () => number;
/** Lo que queda de una carrera cuando solo interesa la nota. */
export interface Run { x: number; posture: number; lean: number; effort: number; frame: number; fallen: boolean }
/** Corre dos cerebros a la vez; tiene que dar exactamente lo mismo que Sim. */
export interface Duo { run(a: Float32Array, b: Float32Array, steps: number): [Run, Run] }

/** Genes en pasos de 1/32 dentro de ±4: el cerebro que se entrena es exactamente el que cabe en un enlace. */
export const quantize = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 32))) / 32 + 0; // +0 evita el -0, que no sobrevive al guardado

const STEPS = TRAIN_SECONDS * 60;
export function race(rig: Rig, genes: Float32Array, world: World, steps = STEPS): Run {
  const s = new Sim(rig, genes, world);
  while (s.frame < steps && !s.fallen) s.step();
  return { x: s.center()[0], posture: s.posture, lean: s.lean, effort: s.effort, frame: s.frame, fallen: s.fallen };
}
export function score(rig: Rig, s: Run): Score {
  const distance = s.x, time = s.frame / 60;
  if (!Number.isFinite(distance)) return { fitness: -1e6, distance: 0, fallen: true };
  // erguido vale más que a rastras: a la mitad de su altura pierde la mayor parte de los puntos
  const up = rig.flat ? 1 : Math.max(0, Math.min(1, (s.posture / s.frame - 0.45) / 0.45));
  // y del derecho mejor que dando volteretas; sin tope, para que enderezarse un poco siempre compense
  const lean = s.lean / s.frame / 0.6, level = rig.flat ? 1 : 1 / (1 + lean * lean);
  const style = (0.25 + 0.75 * up) * level * (s.fallen ? 0.6 : 1);
  const jitter = s.effort / rig.J / time;
  // aguantar sin caerse suma, pero solo si avanza: si no, los de una pata aprenden a quedarse quietos
  const alive = 0.12 * time * Math.max(0, Math.min(1, distance / 3));
  return { fitness: (distance > 0 ? distance * style : distance) + alive - 0.12 * jitter, distance, fallen: s.fallen };
}

export class Evo {
  gen = 0; pop: Being[]; private raw = true; /* aún no ha corrido nadie */ migrant: { genes: Float32Array; from: number } | null = null; group = 0;
  constructor(readonly rig: Rig, readonly world: World, readonly size: number, private rng: Rng = Math.random, seed?: Float32Array, private duo: Duo | null = null) {
    this.pop = Array.from({ length: size }, (_, i) => seed && i < size * 0.6 ? this.born(this.mutate(seed, i ? 0.12 : 0, 0.3), 'guardado', undefined, undefined, undefined, seed) : this.born(this.random(), 'azar'));
  }
  private being(genes: Float32Array, link: Link, sigma = 0.25): Being { return { genes, sigma, link, fitness: 0, distance: 0, fallen: false }; }
  private born(genes: Float32Array, kind: Kin['kind'], sigma?: number, a?: Being, b?: Being, old = a?.genes): Being {
    let changed = 0; if (old) for (let i = 0; i < genes.length; i++) if (genes[i] !== old[i]) changed++;
    return this.being(genes, { me: { gen: this.gen + 1, group: this.group, kind, changed, mate: b ? b.distance : null, distance: 0, genes }, up: a?.link ?? null, from: -1 }, sigma);
  }
  private gauss() { return Math.sqrt(-2 * Math.log(1 - this.rng())) * Math.cos(2 * Math.PI * this.rng()); }
  private random() { return Float32Array.from({ length: this.rig.genes }, () => quantize(this.gauss() * 0.6)); }
  private mutate(g: Float32Array, sigma: number, rate: number) {
    return g.map(v => sigma && this.rng() < rate ? quantize(v + this.gauss() * sigma) : v);
  }
  /** Un paso a la medida de lo que queda por afinar: la diferencia entre otros dos de los buenos. */
  private drift(g: Float32Array, old: Being[]) {
    const { rng } = this, some = () => old[Math.floor(rng() * Math.ceil(old.length / 2))].genes, b = some(), c = some(), force = 0.4 + 0.5 * rng(), rate = rng() < 0.5 ? 0.3 : 0.9;
    return g.map((v, i) => rng() < rate ? quantize(v + force * (b[i] - c[i]) + (rng() < 0.05 ? this.gauss() * 0.05 : 0)) : v);
  }
  /** Camada nueva: se empieza de cero, por si hay una forma mejor de andar. */
  renew() { this.pop = Array.from({ length: this.size }, () => this.born(this.random(), 'azar')); this.raw = true; this.migrant = null; }
  next(): Being {
    const { size, rng } = this;
    if (!this.raw) {
      const old = this.pop, pop = old.slice(0, Math.max(2, size >> 3)).map(o => this.being(o.genes, o.link, o.sigma));
      if (this.migrant) { pop.push(this.being(this.migrant.genes, { me: null, up: null, from: this.migrant.from }, 0.12)); this.migrant = null; }
      const pick = () => old[Math.floor(rng() * rng() * size * 0.45)];
      while (pop.length < size - 3) {
        const a = pick(), b = pick(), cross = rng() < 0.3;
        const sigma = Math.max(0.03, Math.min(0.6, a.sigma * Math.exp(0.35 * this.gauss())));
        const base = cross ? a.genes.map((v, i) => rng() < 0.5 ? v : b.genes[i]) : a.genes;
        const mixed = cross && a.genes !== b.genes; pop.push(this.born(rng() < 0.4 ? this.drift(base, old) : this.mutate(base, sigma, rng() < 0.5 ? 0.08 : 0.4), mixed ? 'cruce' : 'cambio', sigma, a, mixed ? b : undefined));
      }
      while (pop.length < size) pop.push(this.born(this.random(), 'azar'));
      this.pop = pop;
    }
    const { pop, rig, world, duo } = this;
    if (duo) for (let i = 0; i < size; i += 2) {
      const a = pop[i], b = pop[i + 1] ?? a, [ra, rb] = duo.run(a.genes, b.genes, STEPS);
      Object.assign(a, score(rig, ra)); Object.assign(b, score(rig, rb));
    } else for (const o of pop) Object.assign(o, score(rig, race(rig, o.genes, world)));
    for (const o of this.pop) if (o.link.me) o.link.me.distance = o.distance;
    this.pop.sort((a, b) => b.fitness - a.fitness);
    this.gen++; this.raw = false;
    return this.pop[0];
  }
}
