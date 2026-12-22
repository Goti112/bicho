import { Evo, lineage, type Being, type Kin } from '../core/evolve';
import { rig } from '../core/rig';
import type { Skeleton } from '../core/skeleton';
import { Pair } from './fast/pair';
import fast from './fast/pair.wasm?url';
import { WORLDS, type WorldId } from '../core/worlds';

export interface Start { skeleton: Skeleton; world: WorldId; size: number; group: number; seed?: Float32Array }
export type ToWorker = { start: Start } | { migrant: Float32Array; from: number } | { renew: true } | { run: boolean };
export interface Report { gen: number; size: number; genes: Float32Array; fitness: number; distance: number; sample: Float32Array[]; distances: Float32Array; family?: { line: Kin[]; from: number } }

const MAX_GEN = 5000;
let told: Being['link'] | null = null; // la última familia que se ha contado
let evo: Evo | null = null, running = false, queued = false;

function tick() {
  queued = false;
  if (!running || !evo) return;
  const best = evo.next(), reach = evo.size * (evo.gen < 2 ? 1 : 0.6);
  const sample = Array.from({ length: 8 }, () => evo!.pop[Math.floor(Math.random() * reach)].genes);
  const family = best.link === told ? undefined : lineage(best); told = best.link;
  postMessage({ family, gen: evo.gen, size: evo.size, genes: best.genes, fitness: best.fitness, distance: best.distance, sample, distances: Float32Array.from(evo.pop, o => o.distance) } satisfies Report);
  if (evo.gen < MAX_GEN) schedule();
}
function schedule() { if (!queued) { queued = true; setTimeout(tick, 0); } }

/** Con la física rápida si el navegador puede; si no, con la normal, que da lo mismo más despacio. */
async function begin(s: Start) {
  const body = rig(s.skeleton)!, world = WORLDS[s.world];
  const code = await fetch(fast).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  evo = new Evo(body, world, s.size, Math.random, s.seed, code && await Pair.make(code, body, world)); evo.group = s.group; for (const o of evo.pop) o.link.me!.group = s.group; schedule();
}

onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if ('start' in m) { running = true; begin(m.start); }
  else if ('migrant' in m) { if (evo) evo.migrant = { genes: m.migrant, from: m.from }; }
  else if ('renew' in m) evo?.renew();
  else { running = m.run; if (running) schedule(); }
};
