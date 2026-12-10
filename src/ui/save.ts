import type { Edit, Pt } from '../core/skeleton';
import type { SkinId } from '../view/palettes';
import type { WorldId } from '../core/worlds';

/** Lo que un bicho recuerda de un mundo. */
export interface Memory { mind: Float32Array; first: Float32Array; record: number; gens: number; tries: number }
export type Memories = Partial<Record<WorldId, Memory>>;
export interface Saved { size: [number, number]; strokes: Pt[][]; edits: Edit[]; name: string; skin: SkinId; memories: Memories; body: string }

const KEY = 'bicho:1';
// los genes son enteros de 8 bits en pasos de 1/32
const pack = (g: Float32Array) => btoa(String.fromCharCode(...Uint8Array.from(g, v => Math.round(v * 32) + 128)));
const unpack = (s: string) => Float32Array.from(atob(s), c => (c.charCodeAt(0) - 128) / 32);

export function store(s: Saved) {
  const memories = Object.fromEntries(Object.entries(s.memories).map(([k, m]) => [k, { ...m, mind: pack(m.mind), first: pack(m.first) }]));
  const strokes = s.strokes.map(l => l.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, strokes, memories })); } catch { /* sin sitio o en modo privado: se juega igual */ }
}
export function restore(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (!s || !Array.isArray(s.strokes)) return null;
    for (const m of Object.values(s.memories) as { mind: unknown; first: unknown }[]) { m.mind = unpack(m.mind as string); m.first = unpack(m.first as string); }
    return s;
  } catch { return null; }
}
export function forget() { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } }
