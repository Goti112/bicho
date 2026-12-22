import { expect, it, vi } from 'vitest';
import { Evo, lineage } from '../src/core/evolve';
import { EXAMPLES } from '../src/core/examples';
import { rig } from '../src/core/rig';
import { sketch } from '../src/core/skeleton';
import { WORLDS } from '../src/core/worlds';
import { milestones, Relay, thin } from '../src/ui/family';
import { Trainer } from '../src/train/trainer';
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
it('para guardarla se quitan los que menos aportan y se cuenta cuántos faltan', () => {
  const line = Array.from({ length: 100 }, (_, i) => ({ gen: i + 1, group: 0, kind: 'cambio' as const, changed: 3, mate: null, distance: i % 10 ? i - i % 10 + 0.01 * (i % 10) : i, genes: new Float32Array(2) })), out = thin(line, 30);
  expect(out.length).toBe(30); expect([out[0].gen, out.at(-1)!.gen]).toEqual([1, 100]); expect(out.length + out.reduce((a, k) => a + (k.gap ?? 0), 0)).toBe(100); for (const g of [11, 21, 51, 91]) expect(out.some(k => k.gen === g)).toBe(true);
  expect(line.some(k => 'gap' in k)).toBe(false);
});
it('al seguir otro día, la familia continúa donde estaba', () => {
  const sent: any[] = []; let hear: any; vi.stubGlobal('navigator', { hardwareConcurrency: 3 }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('Worker', class { postMessage(m: any) { sent.push(m); } terminate() {} set onmessage(f: any) { hear = f; } });
  const day1 = lineage(grow(4, 14).pop[0]).line, seed = day1.at(-1)!.genes, past = day1.map(k => ({ ...k, gen: k.gen - 14 })), t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano', seed }, 0, past), e = new Evo(body, WORLDS.llano, 24, rand(6), seed);
  const report = () => { const b = e.next(); hear({ data: { gen: e.gen, size: 24, genes: b.genes, fitness: b.fitness, distance: b.distance, sample: [], family: lineage(b) } }); };
  report(); if (t.best!.genes.every((v, i) => v === seed[i])) expect(t.best!.line).toEqual(past);
  for (let i = 0; i < 12; i++) report(); const l = t.best!.line; expect(l.slice(0, past.length)).toEqual(past); expect(l.length).toBeGreaterThan(past.length);
  expect(l.slice(1).every(k => k.kind !== 'guardado' && k.kind !== 'azar')).toBe(true); l.forEach((k, i) => { if (i) expect(k.changed).toBe([...k.genes].filter((v, q) => v !== l[i - 1].genes[q]).length); }); vi.unstubAllGlobals();
});

it('los colores de la carrera van del primer intento al de ahora, sin repetirse', async () => {
  const { between, PAST, SKINS } = await import('../src/view/palettes'); for (const s of Object.values(SKINS)) {
    const c = Array.from({ length: 6 }, (_, k) => between(PAST, s, k / 5)); expect(c[0].css).toBe(PAST.css); expect(c[5].css).toBe(s.css); expect(c[5].flesh).toEqual(s.flesh); expect(new Set(c.map(x => x.css)).size).toBe(6);
  }
});

it('una camada nueva empieza otra familia y sigue contando generaciones', () => {
  const e = grow(5, 10); e.renew(); e.next(); expect(e.gen).toBe(11); const { line } = lineage(e.pop[0]); expect(line).toHaveLength(1); expect(line[0]).toMatchObject({ kind: 'azar', gen: 11 });
  for (let i = 0; i < 8; i++) e.next(); expect(lineage(e.pop[0]).line[0].gen).toBeGreaterThanOrEqual(11);
});
