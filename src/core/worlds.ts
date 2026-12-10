import { sin } from './mathx';

export type WorldId = 'llano' | 'montana' | 'hielo' | 'luna';
const FROM = -30, STEP = 0.05, COUNT = 3801; // tabla de alturas de -30 a 160 m

export class World {
  /** y del suelo cada STEP metros (negativo = más alto), o null si es plano. */
  readonly table: Float64Array | null;
  constructor(readonly id: WorldId, readonly name: string, readonly gravity: number, readonly grip: number, shape?: (x: number) => number) {
    this.table = shape ? Float64Array.from({ length: COUNT }, (_, i) => -shape(FROM + i * STEP)) : null;
  }
  ground(x: number): number {
    if (!this.table) return 0;
    const u = Math.max(0, Math.min(COUNT - 2, (x - FROM) / STEP)), i = Math.floor(u), t = this.table;
    return t[i] + (t[i + 1] - t[i]) * (u - i);
  }
  slope(x: number): number {
    if (!this.table) return 0;
    const i = Math.max(0, Math.min(COUNT - 2, Math.floor((x - FROM) / STEP)));
    return (this.table[i + 1] - this.table[i]) / STEP;
  }
  static readonly FROM = FROM; static readonly STEP = STEP;
}
/** Salida llana y cuestas que se van poniendo serias; iguales para todo el mundo. */
function hills(x: number): number {
  const d = x > 1.5 ? x - 1.5 : x < -2 ? -2 - x : 0, k = Math.min(1, d / 6);
  return k * k * (0.42 * sin(x * 0.62) + 0.12 * sin(x * 1.37 + 1.1) + 0.9 * sin(x * 0.21 + 2)) + 0.045 * Math.min(d, 60);
}
export const WORLDS: Record<WorldId, World> = {
  llano: new World('llano', 'Llano', 9.8, 1),
  montana: new World('montana', 'Montaña', 9.8, 1.1, hills),
  hielo: new World('hielo', 'Hielo', 9.8, 0.14),
  luna: new World('luna', 'Luna', 1.63, 0.9),
};
