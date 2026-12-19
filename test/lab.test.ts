import { describe, expect, it } from 'vitest';
import { anatomy, describeGene } from '../src/core/anatomy';
import { EXAMPLES } from '../src/core/examples';
import { HIDDEN, rig } from '../src/core/rig';
import { Sim } from '../src/core/sim';
import { sketch } from '../src/core/skeleton';
import { WORLDS } from '../src/core/worlds';
import { SIDES, TESTS, toughness } from '../src/core/tough';
import { Evo } from '../src/core/evolve';
import { importance } from '../src/train/probe';
import { rand, randomGenes } from './util';

const make = (n: string) => rig(sketch(EXAMPLES[n])!.skeleton)!;
describe('anatomía', () => {
  it('reconoce las partes del perro', () => {
    const a = anatomy(make('Perro')); expect(a.limbs.map(l => l.name)).toEqual(['Pata 1', 'Pata 2', 'Pata 3', 'Pata 4', 'Cola', 'Cuello']);
    expect(a.joints.map(j => j.name)).toContain('Rodilla · Pata 3');
  });
  it.each(Object.keys(EXAMPLES))('%s: cada articulación tiene un nombre propio', n => {
    const r = make(n), a = anatomy(r), names = a.joints.map(j => j.name);
    expect(new Set(names).size).toBe(r.J); expect(a.senses.length).toBe(r.IN); expect(names.join()).not.toMatch(/undefined|-/);
  });
  it('explica cada gen', () => {
    const r = make('Pollo'), a = anatomy(r); expect(describeGene(0, r, a, HIDDEN)).toBe('Ritmo A → neurona 1'); expect(describeGene(r.genes - 1, r, a, HIDDEN)).toBe('Velocidad del ritmo');
    for (let k = 0; k < r.genes; k++) expect(describeGene(k, r, a, HIDDEN)).not.toMatch(/undefined/);
    expect(new Set(Array.from({ length: r.genes }, (_, k) => describeGene(k, r, a, HIDDEN))).size).toBe(r.genes);
  });
});
describe('apagar piezas', () => {
  const r = make('Pollo'), genes = randomGenes(r, rand(4)), end = (mute: Uint8Array | null) => { const s = new Sim(r, genes, WORLDS.llano); s.mute = mute; for (let i = 0; i < 600; i++) s.step(); return s; };
  it('sin apagar nada no cambia nada', () => expect([...end(new Uint8Array(r.IN + HIDDEN + r.J)).x]).toEqual([...end(null).x]));
  it('la pieza apagada calla de verdad', () => { const m = new Uint8Array(r.IN + HIDDEN + r.J); m[2] = m[r.IN + 3] = m[r.IN + HIDDEN + 1] = 1; const s = end(m); expect([s.input[2], s.hidden[3], s.output[1]]).toEqual([0, 0, 0]); });
  it('la importancia coincide con correrlo a mano', () => {
    const skeleton = sketch(EXAMPLES.Pollo)!.skeleton, a = importance({ skeleton, world: 'llano', genes }), m = new Uint8Array(r.IN + HIDDEN + r.J); m[r.IN + 5] = 1;
    expect(a.whole).toBe(end(null).center()[0]); expect(a.without[r.IN + 5]).toBe(Math.fround(end(m).center()[0]));
  });
});

describe('aguante', () => {
  it('quien no anda no se mide, y quien anda aguanta mejor los empujones hacia delante que hacia atrás', () => {
    const r = make('Perro'); expect(toughness(r, new Float32Array(r.genes), WORLDS.llano)).toBeNull();
    const e = new Evo(r, WORLDS.llano, 48, rand(4)); for (let i = 0; i < 50; i++) e.next(); const h = toughness(r, e.pop[0].genes, WORLDS.llano)!;
    expect(h.length).toBe(SIDES.length); for (const v of h) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(TESTS); } expect(h[3] + h[4]).toBeGreaterThanOrEqual(h[0] + h[1]); expect(toughness(r, e.pop[0].genes, WORLDS.llano)).toEqual(h);
  }, 60000);
});
