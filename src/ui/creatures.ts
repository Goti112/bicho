import type { Edit, Pt, Skeleton } from '../core/skeleton';
import { WORLDS, type WorldId } from '../core/worlds';
import { SKINS, type SkinId } from '../view/palettes';

/** Lo que un bicho recuerda de un mundo. */
export interface Memory { mind: Float32Array; first: Float32Array; record: number; gens: number; tries: number; reach?: number } // record: lo que se ha visto correr; reach: lo que hace ya el mejor cerebro
export type Memories = Partial<Record<WorldId, Memory>>;
export interface Drawing { size: [number, number]; strokes: Pt[][]; edits: Edit[] }
/** Un cuerpo concreto y lo que se aprendió con él. */
export interface Version extends Drawing { skeleton: Skeleton; memories: Memories }
export interface Creature extends Version { id: string; name: string; skin: SkinId; world: WorldId; before: Version | null; touched: number }
export interface Draft extends Drawing { skin: SkinId }
export interface Saved { open: string | null; draft: Draft | null; list: Creature[] }

export type Kinship = 'same' | 'tweaked' | 'new';
/** Con los mismos huesos en otro sitio, el cerebro sirve. Con huesos de más o de menos, no encaja. */
export function kinship(a: Skeleton, b: Skeleton): Kinship {
  if (a.nodes.length !== b.nodes.length || JSON.stringify(a.chains) !== JSON.stringify(b.chains)) return 'new';
  return a.nodes.every((p, i) => Math.hypot(p[0] - b.nodes[i][0], p[1] - b.nodes[i][1]) < 0.006) ? 'same' : 'tweaked';
}
/** Cambia el cuerpo conservando lo aprendido; el de antes queda guardado para comparar o volver. */
export function tweak(c: Creature, next: Drawing & { skeleton: Skeleton }) {
  c.before = { size: c.size, strokes: c.strokes, edits: c.edits, skeleton: c.skeleton, memories: c.memories };
  c.memories = Object.fromEntries(Object.entries(c.memories).map(([w, m]) => [w, { ...m, record: 0, reach: 0 }])); // los récords eran del otro cuerpo
  Object.assign(c, structuredClone({ size: next.size, strokes: next.strokes, edits: next.edits, skeleton: next.skeleton }));
}
export const mark = (m?: Memory) => Math.max(m?.record ?? 0, m?.reach ?? 0);
export function revert(c: Creature) { if (c.before) { Object.assign(c, c.before); c.before = null; } }

// ───────── guardado ─────────
const KEY = 'bicho:2', OLD = 'bicho:1', LIMIT = 40;
// los genes son enteros de 8 bits en pasos de 1/32
const pack = (g: Float32Array) => btoa(String.fromCharCode(...Uint8Array.from(g, v => Math.round(v * 32) + 128)));
const unpack = (s: string) => Float32Array.from(atob(s), c => (c.charCodeAt(0) - 128) / 32);
type Raw = Record<string, any>;
const packAll = (m: Memories) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, mind: pack(v.mind), first: pack(v.first) }]));
const unpackAll = (m: Raw): Memories => Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => k in WORLDS).map(([k, v]) => [k, { ...v, mind: unpack(v.mind), first: unpack(v.first) }]));
const round = (s: Pt[][]) => s.map(l => l.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
const packVersion = <T extends Version>(v: T) => ({ ...v, strokes: round(v.strokes), memories: packAll(v.memories) });

/** Devuelve false si el navegador no deja guardar (sin sitio o en privado). */
export function store(s: Saved): boolean {
  const list = [...s.list].sort((a, b) => b.touched - a.touched).slice(0, LIMIT).map(c => ({ ...packVersion(c), before: c.before && packVersion(c.before) }));
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, draft: s.draft && { ...s.draft, strokes: round(s.draft.strokes) }, list })); return true; } catch { return false; }
}
function revive(c: Raw): Creature | null {
  try {
    if (!Array.isArray(c.strokes) || !c.skeleton?.nodes) return null;
    return { ...c, skin: c.skin in SKINS ? c.skin : 'menta', world: c.world in WORLDS ? c.world : 'llano', memories: unpackAll(c.memories), before: c.before ? { ...c.before, memories: unpackAll(c.before.memories) } : null } as Creature;
  } catch { return null; } // uno estropeado no se lleva a los demás por delante
}
export function restore(): Saved {
  const empty: Saved = { open: null, draft: null, list: [] };
  try {
    const now = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (now) return { open: now.open ?? null, draft: Array.isArray(now.draft?.strokes) ? now.draft : null, list: (now.list ?? []).map(revive).filter(Boolean) };
    const old = JSON.parse(localStorage.getItem(OLD) ?? 'null'); // versión de un solo bicho
    if (!Array.isArray(old?.strokes)) return empty;
    const draft: Draft = { size: old.size, strokes: old.strokes, edits: old.edits ?? [], skin: old.skin in SKINS ? old.skin : 'menta' };
    const worlds = Object.keys(old.memories ?? {});
    const c = old.body && worlds.length ? revive({ ...draft, id: 'primero', name: old.name || 'Sin nombre', skeleton: JSON.parse(old.body), memories: old.memories, world: worlds[worlds.length - 1], before: null, touched: 1 }) : null;
    return { open: c ? c.id : null, draft, list: c ? [c] : [] };
  } catch { return empty; }
}
