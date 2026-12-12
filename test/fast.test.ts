// @ts-expect-error: solo corre en Node y el proyecto no lleva sus tipos
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Evo, race } from '../src/core/evolve';
import { EXAMPLES } from '../src/core/examples';
import { rig } from '../src/core/rig';
import { sketch } from '../src/core/skeleton';
import { WORLDS, type WorldId } from '../src/core/worlds';
import { Pair } from '../src/train/fast/pair';
import { rand, randomGenes } from './util';

const code = readFileSync('src/train/fast/pair.wasm');
for (const world of Object.keys(WORLDS) as WorldId[]) it(`la física rápida da lo mismo que la normal, bit a bit: ${world}`, async () => {
  for (const name of Object.keys(EXAMPLES)) {
    const r = rig(sketch(EXAMPLES[name as keyof typeof EXAMPLES])!.skeleton)!, duo = (await Pair.make(code, r, WORLDS[world]))!;
    expect(duo).not.toBeNull();
    for (let i = 0; i < 12; i += 2) { // unos caen y otros llegan: los dos carriles acaban en momentos distintos
      const a = randomGenes(r, rand(i), 2), b = randomGenes(r, rand(i + 1), 2);
      expect(duo.run(a, b, 600)).toEqual([race(r, a, WORLDS[world]), race(r, b, WORLDS[world])]);
    }
  }
});
it('entrenar con una u otra lleva al mismo campeón', async () => {
  const r = rig(sketch(EXAMPLES.Pollo)!.skeleton)!, w = WORLDS.montana, duo = await Pair.make(code, r, w);
  const slow = new Evo(r, w, 15, rand(3)), quick = new Evo(r, w, 15, rand(3), undefined, duo);
  for (let i = 0; i < 4; i++) { slow.next(); quick.next(); }
  expect(quick.pop.map(o => [o.fitness, o.distance])).toEqual(slow.pop.map(o => [o.fitness, o.distance])); expect(quick.pop[0].genes).toEqual(slow.pop[0].genes);
});
it('si el navegador no puede con ella, lo dice en vez de romperse', async () => {
  expect(await Pair.make(new Uint8Array([1, 2, 3]), rig(sketch(EXAMPLES.Perro)!.skeleton)!, WORLDS.llano)).toBeNull();
});
