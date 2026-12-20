import { HIDDEN, rig, type Rig } from '../core/rig';
import { Sim } from '../core/sim';
import type { Skeleton } from '../core/skeleton';
import { toughness } from '../core/tough';
import { WORLDS, type WorldId } from '../core/worlds';

export interface Ask { id: number; skeleton: Skeleton; world: WorldId; genes: Float32Array; old?: { rig: Rig; genes: Float32Array } | null }
export interface Answer { id: number; whole: number; without: Float32Array; held: number[] | null; before: number[] | null }

/** Corre 10 s con el cerebro entero y otra vez por cada pieza apagada: así se sabe qué hace falta de verdad. */
export function importance({ skeleton, world, genes }: Omit<Ask, 'id'>): Omit<Answer, 'id' | 'held' | 'before'> {
  const r = rig(skeleton)!, n = r.IN + HIDDEN + r.J;
  const run = (off: number) => { const s = new Sim(r, genes, WORLDS[world]); if (off >= 0) { s.mute = new Uint8Array(n); s.mute[off] = 1; } for (let i = 0; i < 600; i++) s.step(); return s.center()[0]; };
  return { whole: run(-1), without: Float32Array.from({ length: n }, (_, i) => run(i)) };
}
if (typeof document === 'undefined' && typeof postMessage === 'function') onmessage = (e: MessageEvent<Ask>) => postMessage({ id: e.data.id, ...importance(e.data), held: toughness(rig(e.data.skeleton)!, e.data.genes, WORLDS[e.data.world]), before: e.data.old ? toughness(e.data.old.rig, e.data.old.genes, WORLDS[e.data.world]) : null } satisfies Answer);
