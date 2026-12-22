import type { WorldId } from '../core/worlds';
export type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 1.35)) as RGB;
export interface Palette { index: number; top: RGB; mid: RGB; deep: RGB; rim: RGB; soil: RGB; clone: RGB }
const p = (index: number, ...c: string[]): Palette => {
  const [top, mid, deep, rim, soil, clone] = c.map(hex);
  return { index, top, mid, deep, rim, soil, clone };
};
export const PALETTES: Record<WorldId, Palette> = {
  llano: p(0, '#1b7f8c', '#0c4458', '#04141f', '#7ff5e2', '#2a7f7c', '#7fdcf0'),
  montana: p(1, '#5b3a93', '#3a2068', '#120a26', '#e2a4ff', '#5a3c86', '#c9a0ff'),
  hielo: p(2, '#1a3a78', '#4f86b5', '#0c2c4e', '#d8f6ff', '#9fd4ea', '#b5e6ff'),
  luna: p(3, '#05060f', '#0d1024', '#080a14', '#c8d2ff', '#7d8296', '#aab6ff'),
};
export type SkinId = 'menta' | 'lima' | 'limon' | 'mandarina' | 'uva' | 'cielo';
export interface Skin { name: string; css: string; flesh: RGB; edge: RGB; warm: RGB }
const skin = (name: string, css: string, edge: string, warm: string): Skin => ({ name, css, flesh: hex(css), edge: hex(edge), warm: hex(warm) });
export const SKINS: Record<SkinId, Skin> = {
  menta: skin('Menta', '#1fb8a6', '#a8ffe9', '#ff9a6b'),
  lima: skin('Lima', '#7fd043', '#e6ffb8', '#ffb347'),
  limon: skin('Limón', '#f0c01c', '#fff0b0', '#ff7a4d'),
  mandarina: skin('Mandarina', '#f57a2a', '#ffcf9a', '#ff4a6e'),
  uva: skin('Uva', '#9a63f0', '#e6ccff', '#ff8fb0'),
  cielo: skin('Cielo', '#3f97f5', '#c4e6ff', '#ffc46b'),
};
/** Un tono intermedio entre dos: t = 0 es a, t = 1 es b. */
export function between(a: Skin, b: Skin, t: number): Skin {
  const mix = (p: RGB, q: RGB) => p.map((v, i) => v * (1 - t) + q[i] * t) as RGB, c = [1, 3, 5].map(i => { const p = parseInt(a.css.slice(i, i + 2), 16), q = parseInt(b.css.slice(i, i + 2), 16); return Math.round(p + (q - p) * t).toString(16).padStart(2, '0'); });
  return { name: b.name, css: `#${c.join('')}`, flesh: mix(a.flesh, b.flesh), edge: mix(a.edge, b.edge), warm: mix(a.warm, b.warm) };
}
/** El primer intento: gris rosado, para que nunca se confunda con el bicho de ahora. */
export const PAST: Skin = skin('Antes', '#b06a78', '#e0a8b2', '#8a4a58');
