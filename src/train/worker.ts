import { Evo } from '../core/evolve';
import { rig } from '../core/rig';
import type { Skeleton } from '../core/skeleton';
import { WORLDS, type WorldId } from '../core/worlds';

export interface Start { skeleton: Skeleton; world: WorldId; size: number; seed?: Float32Array }
export type ToWorker = { start: Start } | { migrant: Float32Array } | { run: boolean };
export interface Report { gen: number; size: number; genes: Float32Array; fitness: number; distance: number; sample: Float32Array[]; distances: Float32Array }

const MAX_GEN = 1500;
let evo: Evo | null = null, running = false, queued = false;

function tick() {
  queued = false;
  if (!running || !evo) return;
  const best = evo.next(), reach = evo.size * (evo.gen < 2 ? 1 : 0.6);
  const sample = Array.from({ length: 8 }, () => evo!.pop[Math.floor(Math.random() * reach)].genes);
  postMessage({ gen: evo.gen, size: evo.size, genes: best.genes, fitness: best.fitness, distance: best.distance, sample, distances: Float32Array.from(evo.pop, o => o.distance) } satisfies Report);
  if (evo.gen < MAX_GEN) schedule();
}
function schedule() { if (!queued) { queued = true; setTimeout(tick, 0); } }

onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if ('start' in m) { evo = new Evo(rig(m.start.skeleton)!, WORLDS[m.start.world], m.start.size, Math.random, m.start.seed); running = true; schedule(); }
  else if ('migrant' in m) { if (evo) evo.migrant = m.migrant; }
  else { running = m.run; if (running) schedule(); }
};
