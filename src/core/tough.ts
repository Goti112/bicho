import type { Rig } from './rig';
import { DT, Sim } from './sim';
import type { World } from './worlds';

/** Vigila si un bicho empujado vuelve a llevar buen ritmo, sin arrastrarse, medio segundo seguido. */
export class Recovery {
  private ok = 0;
  constructor(readonly at: number, readonly before: number) {}
  /** Segundos que ha tardado, -1 si ya no se levanta, o null si aún no se sabe. */
  check(s: Sim, speed: number): number | null {
    const since = s.frame / 60 - this.at; if (since < 0.25) return null;
    let drag = false; for (const i of s.rig.noble) if (s.touch[i]) drag = true;
    this.ok = !drag && speed > Math.max(0.4, this.before * 0.6) ? this.ok + DT : 0;
    return this.ok >= 0.5 ? since - 0.5 : since > 3.5 ? -1 : null;
  }
}

/** Direcciones de prueba, en m/s para un empujón de fuerza 1. */
export const SIDES: readonly [string, number, number][] = [['hacia atrás', -1, 0], ['hacia atrás y arriba', -0.8, -0.6], ['hacia arriba', 0, -1], ['hacia delante y arriba', 0.8, -0.6], ['hacia delante', 1, 0]];
const FORCES = [3, 5], WHEN = [180, 330, 480];
/** Cuántos empujones aguanta en cada dirección, de TESTS. null si todavía no anda. */
export const TESTS = FORCES.length * WHEN.length;
export function toughness(rig: Rig, genes: Float32Array, world: World): number[] | null {
  const s = new Sim(rig, genes, world), held = SIDES.map(() => 0), base = { speed: 0, x: s.center()[0] };
  const walk = (a: Sim, v: { speed: number; x: number }) => { a.step(); const n = a.center()[0]; v.speed += ((n - v.x) / DT - v.speed) * 0.1; v.x = n; };
  const whole = new Sim(rig, genes, world); while (whole.frame < 600) whole.step(); if (whole.center()[0] < 4) return null; // menos de 0,4 m/s no es andar
  for (const frame of WHEN) {
    while (s.frame < frame) walk(s, base);
    SIDES.forEach(([, vx, vy], i) => { for (const f of FORCES) {
      const t = s.twin(), v = { ...base }, r = new Recovery(t.frame / 60, base.speed); t.push(t.center(), vx * f, vy * f);
      let end: number | null = null; while (end === null) { walk(t, v); end = r.check(t, v.speed); } if (end >= 0) held[i]++;
    } });
  }
  return held;
}
