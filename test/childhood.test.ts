import { describe, expect, it } from 'vitest';
import { Evo } from '../src/core/evolve';
import { EXAMPLES } from '../src/core/examples';
import { race } from '../src/core/link';
import { rig } from '../src/core/rig';
import { sketch } from '../src/core/skeleton';
import { WORLDS } from '../src/core/worlds';
import { childhood } from '../src/ui/family';
import { SKINS } from '../src/view/palettes';
import { Stage } from '../src/view/stage';
import { rand, randomGenes } from './util';

const marks = (...d: number[]) => d.map(distance => ({ distance }));
describe('qué etapas se enseñan', () => {
  it('van a más, son pocas y acaban en el mejor', () => {
    const out = childhood(marks(2, 1.5, 6, 5, 9, 14, 15, 22, 21, 30), 0.4).map(c => c.distance);
    expect(out.length).toBeGreaterThan(2); expect(out.length).toBeLessThanOrEqual(4); expect(out.at(-1)).toBe(30); expect(out).toEqual([...out].sort((a, b) => a - b));
  });
  it('el que llegó lejos dando volteretas no estropea la historia', () => { expect(childhood(marks(24.7, 5, 9, 13, 17), 0).map(c => c.distance)).toEqual([5, 9, 13, 17]); });
  it('si casi no ha mejorado, no se inventa nada', () => { expect(childhood([], 1)).toEqual([]); expect(childhood(marks(0.5, 1.2, 1.4), 1)).toEqual([]); });
  it('con un solo campeón, una etapa', () => { expect(childhood(marks(8), 0)).toHaveLength(1); });
  it('un recién nacido que va hacia atrás cuenta como cero', () => { expect(childhood(marks(0.3), -5)).toEqual([]); });
});

const skeleton = sketch(EXAMPLES.Gusano)!.skeleton, body = rig(skeleton)!, evo = new Evo(body, WORLDS.llano, 24, rand(4)), champions: { genes: Float32Array; distance: number; gen: number }[] = [];
for (let i = 0; i < 25; i++) { const b = evo.next(); if (!champions.length || b.distance > champions.at(-1)!.distance) champions.push({ genes: b.genes, distance: b.distance, gen: evo.gen }); }
const baby = randomGenes(body, rand(8), 0.3), silent = { born() {}, step() {}, record() {}, push() {} } as any;
function play(gens = 0) {
  const said: string[] = [], trainer = { best: { genes: champions.at(-1)!.genes }, ready: true, gen: 25, champions, sample: (n: number) => Array.from({ length: Math.min(2, n) }, () => baby) };
  const stage = new Stage(body, 'llano', trainer, SKINS.menta, { gens, record: 0, ...(gens && { mind: champions[0].genes, first: baby }) }, silent, t => said.push(t));
  const round = () => { const now = stage.lead; let t = 0; while (stage.lead === now && t < 60) { stage.update(1 / 60); t += 1 / 60; } return t; };
  stage.update(1 / 60); return { stage, said, round };
}
describe('la infancia en pantalla', () => {
  it('después de nacer se ve cada etapa, con sus metros de verdad y deprisa', () => {
    const { stage, round } = play(), want = childhood(champions, stage.birth); expect(want.length).toBeGreaterThan(0); expect(stage.kid).toBeNull(); round();
    for (const c of want) {
      expect(stage.kid).toBe(c); expect(stage.gen).toBe(c.gen); const now = stage.lead!; let far = 0, t = 0;
      while (stage.lead === now) { stage.update(1 / 60); t += 1 / 60; if (stage.lead === now) far = stage.x; }
      expect(far).toBeCloseTo(race({ skeleton, genes: c.genes, world: 'llano' }), 6); expect(t).toBeLessThan(5);
    }
    expect(stage.kid).toBeNull(); expect(stage.lead!.genes).toBe(champions.at(-1)!.genes); expect(round()).toBeGreaterThan(10);
  });
  it('el que ya había entrenado no vuelve a ser pequeño', () => { const { stage, round } = play(40); round(); expect(stage.kid).toBeNull(); });
  it('se puede saltar', () => { const { stage, round } = play(); round(); expect(stage.kid).not.toBeNull(); stage.skip(); expect(stage.kid).toBeNull(); round(); expect(stage.kid).toBeNull(); });
  it('un experimento la termina', () => { const { stage, round } = play(); round(); stage.rewind(champions[0].genes, 1); expect(stage.kid).toBeNull(); stage.experiment(null); expect(stage.kid).toBeNull(); });
  it('al acabar una ronda normal dice cuánto ha mejorado desde que nació', () => {
    const { stage, said, round } = play(); round(); stage.skip(); said.length = 0; round(); expect(said.some(s => /^\d+,\d m: \d+,\d más que al nacer$/.test(s))).toBe(true);
  });
});
