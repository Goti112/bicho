import { T } from '../i18n';
import type { Kin } from '../core/evolve';
import type { Edit, Pt, Skeleton } from '../core/skeleton';
import { WORLDS, type WorldId } from '../core/worlds';
import { SKINS, type SkinId } from '../view/palettes';

/** Lo que un bicho recuerda de un mundo. */
export interface Memory { mind: Float32Array; first: Float32Array; record: number; gens: number; tries: number; reach?: number; family?: Kin[] } // record: lo que se ha visto correr; reach: lo que hace ya el mejor cerebro; family: sus antepasados, con la generación contada desde el principio
export type Memories = Partial<Record<WorldId, Memory>>;
export interface Drawing { size: [number, number]; strokes: Pt[][]; edits: Edit[] }
/** Un cuerpo concreto y lo que se aprendió con él. */
export interface Version extends Drawing { skeleton: Skeleton; memories: Memories }
export interface Creature extends Version { id: string; name: string; skin: SkinId; world: WorldId; before: Version | null; touched: number; /** Ya se le ha propuesto a su dueño que lo enseñe. */ shown?: boolean }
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
  c.memories = Object.fromEntries(Object.entries(c.memories).map(([w, m]) => [w, { ...m, record: 0, reach: 0, family: undefined }])); // los récords eran del otro cuerpo
  Object.assign(c, structuredClone({ size: next.size, strokes: next.strokes, edits: next.edits, skeleton: next.skeleton }));
}
export const mark = (m?: Memory) => Math.max(m?.record ?? 0, m?.reach ?? 0);
export function revert(c: Creature) { if (c.before) { Object.assign(c, c.before); c.before = null; } }

// ───────── guardado ─────────
const KEY = 'bicho:2', OLD = 'bicho:1', LIMIT = 40, FAMILIES = 12; // las familias ocupan: solo las de los últimos bichos
// los genes son enteros de 8 bits en pasos de 1/32
const packed = new WeakMap<Float32Array, string>(); // se guarda cada pocos segundos y casi nada cambia
const pack = (g: Float32Array) => { let s = packed.get(g); if (!s) packed.set(g, s = btoa(String.fromCharCode(...Uint8Array.from(g, v => Math.round(v * 32) + 128)))); return s; };
const unpack = (s: string) => { const g = Float32Array.from(atob(s), c => (c.charCodeAt(0) - 128) / 32); packed.set(g, s); return g; };
type Raw = Record<string, any>;
const packKin = (k: Kin) => ({ ...k, genes: pack(k.genes) });
function unpackKin(raw: unknown, size: number): Kin[] | undefined {
  try { const f = (raw as Raw[]).map(k => ({ ...k, genes: unpack(k.genes) }) as Kin); return f.length && f.every(k => k.genes.length === size && Number.isFinite(k.gen) && Number.isFinite(k.distance) && k.group >= 0) ? f : undefined; } catch { return undefined; } // sin familia, pero con bicho
}
const packAll = (m: Memories, kin: boolean) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, mind: pack(v.mind), first: pack(v.first), family: kin ? v.family?.map(packKin) : undefined }]));
const unpackAll = (m: Raw): Memories => Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => k in WORLDS).map(([k, v]) => { const mind = unpack(v.mind), family = unpackKin(v.family, mind.length), { family: _, ...rest } = v; return [k, { ...rest, mind, first: unpack(v.first), ...(family && { family }) }]; }));
const round = (s: Pt[][]) => s.map(l => l.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
const packVersion = <T extends Version>(v: T, kin: boolean) => ({ ...v, strokes: round(v.strokes), memories: packAll(v.memories, kin) });

// Puede haber varias pestañas abiertas: lo último que esta leyó o escribió, y los bichos que había
let last: string | null = null, known = new Set<string>();
/** Junta la lista de esta pestaña con lo que haya guardado otra. El bicho abierto aquí manda en el mundo en el que está. */
export function merge(mine: Creature[], open: Creature | null): Creature[] {
  try { if (localStorage.getItem(KEY) === last) return mine; } catch { return mine; }
  const before = known, there = new Map(restore().list.map(c => [c.id, c]));
  const kept = mine.filter(c => c === open || there.has(c.id) || !before.has(c.id)).map(c => { // si estaba guardado y ya no está, lo borró la otra
    const o = there.get(c.id); if (!o || o.touched <= c.touched) return c; if (c !== open) return o;
    if (kinship(o.skeleton, c.skeleton) === 'same') c.memories = { ...c.memories, ...o.memories, ...(c.memories[c.world] && { [c.world]: c.memories[c.world] }) }; return c;
  });
  const have = new Set(mine.map(c => c.id)); return [...kept, ...[...there.values()].filter(c => !have.has(c.id) && !before.has(c.id))]; // si lo conocía y no lo tengo, lo he borrado yo
}

// el texto de los bichos que no están abiertos se reutiliza: solo cambia el que está entrenando
const texts = new WeakMap<Creature, { key: string; text: string }>();
function write(c: Creature, kin: boolean, fresh: boolean): string {
  const key = `${c.touched} ${c.skin} ${c.name} ${!!c.before} ${kin}`, old = texts.get(c); if (!fresh && old?.key === key) return old.text;
  const text = JSON.stringify({ ...packVersion(c, kin), before: c.before && packVersion(c.before, kin) }); if (fresh) texts.delete(c); else texts.set(c, { key, text }); return text;
}

/** Devuelve false si el navegador no deja guardar (sin sitio o en privado). */
export function store(s: Saved): boolean {
  const recent = [...s.list].sort((a, b) => b.touched - a.touched).slice(0, LIMIT);
  for (const families of [FAMILIES, 1, 0]) try { // si no caben, antes se pierden las familias que los bichos
    const head = JSON.stringify({ open: s.open, draft: s.draft && { ...s.draft, strokes: round(s.draft.strokes) } });
    const text = `${head.slice(0, -1)},"list":[${recent.map((c, i) => write(c, i < families, c.id === s.open)).join()}]}`; localStorage.setItem(KEY, text);
    last = text; known = new Set(recent.map(c => c.id)); return true;
  } catch { /* no cabe: con menos */ }
  return false;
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
    last = localStorage.getItem(KEY); known = new Set(); const now = JSON.parse(last ?? 'null');
    if (now) { const list: Creature[] = (now.list ?? []).map(revive).filter(Boolean); known = new Set(list.map(c => c.id)); return { open: now.open ?? null, draft: Array.isArray(now.draft?.strokes) ? now.draft : null, list }; }
    const old = JSON.parse(localStorage.getItem(OLD) ?? 'null'); // versión de un solo bicho
    if (!Array.isArray(old?.strokes)) return empty;
    const draft: Draft = { size: old.size, strokes: old.strokes, edits: old.edits ?? [], skin: old.skin in SKINS ? old.skin : 'menta' };
    const worlds = Object.keys(old.memories ?? {});
    const c = old.body && worlds.length ? revive({ ...draft, id: 'primero', name: old.name || T.unnamed, skeleton: JSON.parse(old.body), memories: old.memories, world: worlds[worlds.length - 1], before: null, touched: 1 }) : null;
    return { open: c ? c.id : null, draft, list: c ? [c] : [] };
  } catch { return empty; }
}
