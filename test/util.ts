import { EXAMPLES } from '../src/core/examples';
import { quantize } from '../src/core/evolve';
import { rig, type Rig } from '../src/core/rig';
import { Sim } from '../src/core/sim';
import type { Skeleton } from '../src/core/skeleton';
import { sketch } from '../src/core/skeleton';
import { WORLDS } from '../src/core/worlds';

export function rand(seed: number) { // mulberry32
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const randomGenes = (r: Rig, rng: () => number, amp = 1) => Float32Array.from({ length: r.genes }, () => quantize((rng() * 2 - 1) * amp));

/** Posiciones finales, bit a bit, de una carrera por mundo. Se compara también entre navegadores. */
export function fingerprint(sk: Skeleton = sketch(EXAMPLES.Perro)!.skeleton): string {
  return Object.values(WORLDS).map(w => {
    const r = rig(sk)!, s = new Sim(r, randomGenes(r, rand(3)), w);
    for (let i = 0; i < 900; i++) s.step();
    let h = 2166136261;
    for (const b of new Uint8Array(Float64Array.from([...s.x, ...s.y]).buffer)) h = Math.imul(h ^ b, 16777619);
    return (h >>> 0).toString(16);
  }).join('-');
}
