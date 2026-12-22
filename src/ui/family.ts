import { type Kin, TRAIN_SECONDS } from '../core/evolve';
import type { Rig } from '../core/rig';
import { Sim } from '../core/sim';
import type { World } from '../core/worlds';

/** Unos pocos antepasados que cuentan la historia: el primero, el de ahora y los que por el camino llegaron a cada cuarto de la marca. */
export function milestones(line: Kin[], count: number): number[] {
  if (!line.length) return []; const last = line.length - 1, from = line[0].distance, to = line[last].distance, out = new Set([0]);
  for (let k = 1; k < count - 1; k++) { const i = line.findIndex(a => a.distance >= from + (to - from) * k / (count - 1)); if (i > 0 && i < last) out.add(i); }
  out.add(last); return [...out].sort((a, b) => a - b);
}

/**
 * Las etapas que se enseñan nada más nacer: unos pocos campeones, cada uno llega más lejos que el anterior, y el último es el de ahora.
 * Se eligen hacia atrás desde él: al principio, alguno llega lejos dando volteretas, y con ese por delante parecería que aprender a andar es ir a peor.
 */
export function childhood<T extends { distance: number }>(champions: T[], birth: number, count = 4): T[] {
  const from = Math.max(0, birth), best = champions.at(-1); if (!best || best.distance <= from + 0.5) return [];
  const up = [best]; for (const c of [...champions].reverse()) if (c.distance > from + 0.5 && c.distance < up[0].distance - 0.5) up.unshift(c);
  const out: T[] = []; for (let k = 1; k < count; k++) { const c: T = up.find(u => u.distance >= from + (best.distance - from) * k / count)!; if (c !== best && !out.includes(c)) out.push(c); }
  return [...out, best];
}

/** Para guardar: como mucho `max`, quitando los que apenas cambiaron la marca. El primero y el último se quedan siempre. */
export function thin(line: Kin[], max = 60): Kin[] {
  const out = line.map(k => ({ ...k }));
  while (out.length > max) {
    let at = 1, least = Infinity; for (let i = 1; i < out.length - 1; i++) { const d = Math.abs(out[i].distance - out[i - 1].distance); if (d < least) { least = d; at = i; } }
    out[at + 1].gap = (out[at + 1].gap ?? 0) + 1 + (out[at].gap ?? 0); out.splice(at, 1);
  }
  return out;
}

/** Carrera en directo entre antepasados del mismo cuerpo. Cada uno corre exactamente lo que corrió al entrenar. */
export class Relay {
  runners: { kin: Kin; sim: Sim }[] = []; private owed = 0; private wait = 0;
  constructor(readonly rig: Rig, readonly world: World) {}
  start(kin: Kin[]) { this.runners = kin.map(k => ({ kin: k, sim: new Sim(this.rig, k.genes, this.world) })); this.owed = this.wait = 0; }
  /** Avanza; true cuando ya se ha visto el final y toca otra. */
  update(dt: number): boolean {
    this.owed = Math.min(this.owed + dt * 60, 4); let going = false;
    for (; this.owed >= 1; this.owed--) for (const { sim } of this.runners) if (sim.frame < TRAIN_SECONDS * 60 && !sim.fallen) sim.step();
    for (const { sim } of this.runners) if (sim.frame < TRAIN_SECONDS * 60 && !sim.fallen) going = true;
    this.wait = going ? 0 : this.wait + dt; return this.wait > 1.8;
  }
}
