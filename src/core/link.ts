import { T } from '../i18n';
import { rig } from './rig';
import { Sim } from './sim';
import { MAX_NODES, type Chain, type Pt, type Skeleton } from './skeleton';
import { WORLDS, type WorldId } from './worlds';

/** Un bicho con su cerebro, listo para correr en otro ordenador. */
export interface Runner { skeleton: Skeleton; genes: Float32Array; world: WorldId; name: string; skin: number; gens: number }
export const NAME_MAX = 18;
const VERSION = 1, ORDER: WorldId[] = ['llano', 'montana', 'hielo', 'luna'], REACH = 2.5, MAX_IDS = 160, MAX_CHAINS = 60;

/** Metros en 10 segundos. Sale lo mismo en cualquier navegador. */
export function race(r: Pick<Runner, 'skeleton' | 'genes' | 'world'>): number {
  const s = new Sim(rig(r.skeleton)!, r.genes, WORLDS[r.world]); for (let i = 0; i < 600; i++) s.step(); return s.center()[0];
}
const check = (b: Uint8Array, end: number) => { let h = 2166136261; for (let i = 0; i < end; i++) h = Math.imul(h ^ b[i], 16777619); return (h ^ h >>> 16) & 0xffff; };

export function encode(r: Runner): string {
  const name = new TextEncoder().encode([...r.name].slice(0, NAME_MAX).join('')), out: number[] = [VERSION, ORDER.indexOf(r.world), r.skin], u16 = (v: number) => out.push(v >> 8 & 255, v & 255);
  u16(Math.min(65535, r.gens)); out.push(name.length, ...name, r.skeleton.nodes.length);
  for (const p of r.skeleton.nodes) for (const v of p) u16(Math.round(v * 500) + 32768);
  out.push(r.skeleton.chains.length); for (const c of r.skeleton.chains) out.push(c.closed ? 1 : 0, c.ids.length, ...c.ids);
  u16(r.genes.length); for (const g of r.genes) out.push(Math.round(g * 32) + 128);
  u16(check(Uint8Array.from(out), out.length));
  return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Un enlace puede venir cortado o manipulado: o sale un bicho que corre de verdad, o null. */
export function decode(code: string): (Runner & { mark: number }) | null {
  try {
    if (code.length > 4000) return null;
    const b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); let at = 0;
    if (b.length < 20 || (b[b.length - 2] << 8 | b[b.length - 1]) !== check(b, b.length - 2)) return null;
    const u8 = () => { if (at >= b.length - 2) throw 0; return b[at++]; }, u16 = () => u8() << 8 | u8(), bad = (no: boolean) => { if (no) throw 0; };
    bad(u8() !== VERSION); const world = ORDER[u8()], skin = u8(), gens = u16(); bad(!world);
    const raw = Uint8Array.from({ length: u8() }, u8), name = [...new TextDecoder().decode(raw).replace(/[\p{C}\u2028\u2029]/gu, '')].slice(0, NAME_MAX).join('').trim() || T.unnamed;
    const n = u8(); bad(n < 3 || n > MAX_NODES);
    const nodes = Array.from({ length: n }, (): Pt => [(u16() - 32768) / 500, (u16() - 32768) / 500]); bad(nodes.flat().some(v => Math.abs(v) > REACH));
    let ids = 0; const m = u8(); bad(!m || m > MAX_CHAINS);
    const chains = Array.from({ length: m }, (): Chain => { const closed = u8() === 1, len = u8(); ids += len; bad(len < (closed ? 3 : 2) || ids > MAX_IDS); return { closed, ids: Array.from({ length: len }, u8) }; });
    const used = new Set(chains.flatMap(c => c.ids)); bad(used.size !== n || [...used].some(i => i >= n));
    const skeleton = { nodes, chains }, body = rig(skeleton); bad(!body || u16() !== body.genes);
    const genes = Float32Array.from({ length: body!.genes }, () => (u8() - 128) / 32); bad(at !== b.length - 2);
    const mark = race({ skeleton, genes, world }); bad(!Number.isFinite(mark) || Math.abs(mark) > 500);
    return { skeleton, genes, world, name, skin, gens, mark };
  } catch { return null; }
}
