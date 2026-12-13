import { expect, it } from 'vitest';
import { Evo, lineage } from '../src/core/evolve';
import { EXAMPLES } from '../src/core/examples';
import { rig } from '../src/core/rig';
import { sketch } from '../src/core/skeleton';
import { WORLDS } from '../src/core/worlds';
import { milestones, Relay } from '../src/ui/family';
import { rand } from './util';

const body = rig(sketch(EXAMPLES.Gusano)!.skeleton)!, grow = (seed: number, gens: number) => { const e = new Evo(body, WORLDS.llano, 24, rand(seed)); for (let i = 0; i < gens; i++) e.next(); return e; };
it('la familia va del primero al campeón y sus datos cuadran', () => {
  const e = grow(4, 14), { line, from } = lineage(e.pop[0]); expect(from).toBe(-1); expect(line.length).toBeGreaterThan(3);
  expect(line[0].kind).toBe('azar'); expect(line.at(-1)!.genes).toBe(e.pop[0].genes); expect(line.at(-1)!.distance).toBe(e.pop[0].distance);
  line.forEach((k, i) => { if (!i) return; const up = line[i - 1]; expect(k.gen).toBeGreaterThan(up.gen); expect(k.changed).toBe([...k.genes].filter((v, q) => v !== up.genes[q]).length); expect(k.kind === 'cruce').toBe(k.mate !== null); });
});
it('los hijos de un visitante recuerdan qué campeón era', () => {
  const e = grow(5, 1), star = grow(9, 25).pop[0]; e.migrant = { genes: star.genes, from: 7 }; e.next(); expect(lineage(e.pop[0])).toEqual({ line: [], from: 7 });
  for (let i = 0; i < 6; i++) e.next(); expect(lineage(e.pop[0]).from).toBe(7);
});
it('en la carrera cada antepasado repite exactamente su marca', () => {
  const { line } = lineage(grow(4, 14).pop[0]), pick = milestones(line, 5), run = new Relay(body, WORLDS.llano); expect(pick[0]).toBe(0); expect(pick.at(-1)).toBe(line.length - 1); expect(pick.length).toBeLessThanOrEqual(5);
  run.start(pick.map(i => line[i])); let n = 0; while (!run.update(1 / 60) && n++ < 2000); for (const r of run.runners) expect(r.sim.center()[0]).toBe(r.kin.distance);
});
