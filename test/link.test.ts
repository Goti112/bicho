import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../src/core/examples';
import { decode, encode, race, type Runner } from '../src/core/link';
import { rig } from '../src/core/rig';
import { sketch } from '../src/core/skeleton';
import { WORLDS, type WorldId } from '../src/core/worlds';
import { rand, randomGenes } from './util';

const make = (n = 'Perro', world: WorldId = 'llano', seed = 5): Runner => { const skeleton = sketch(EXAMPLES[n])!.skeleton; return { skeleton, genes: randomGenes(rig(skeleton)!, rand(seed), 3), world, name: 'Señor Ñu 🦆', skin: 2, gens: 812 }; };
describe('enlace', () => {
  it.each(Object.keys(EXAMPLES).flatMap(n => Object.keys(WORLDS).map(w => [n, w as WorldId] as const)))('%s en %s llega igual y corre lo mismo', (n, w) => {
    const r = make(n, w), code = encode(r), { mark, ...back } = decode(code)!;
    expect(back).toEqual(r); expect(mark).toBe(race(r)); expect(code.length).toBeLessThan(1200); expect(code).toMatch(/^[\w-]+$/);
  });
  it('rechaza lo cortado, lo cambiado y la basura', () => {
    const code = encode(make()); for (const bad of ['', 'x', '%%%', code.slice(0, -1), code.slice(0, 200), 'A'.repeat(900), code.repeat(9)]) expect(decode(bad)).toBeNull();
    for (let i = 0; i < code.length; i += 7) expect(decode(code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1))).toBeNull();
  });
  it('aunque la suma cuadre, un cuerpo imposible no pasa', () => {
    const r = make(), broken = (f: (r: Runner) => void) => { const c = structuredClone(r); f(c); return decode(encode(c)); };
    expect(broken(c => { c.skeleton.chains[1].ids[0] = 99; })).toBeNull(); expect(broken(c => { c.skeleton.nodes[0][0] = 30; })).toBeNull();
    expect(broken(c => { c.genes = c.genes.slice(1); })).toBeNull(); expect(broken(c => { c.skeleton.chains = []; })).toBeNull();
    expect(broken(c => { c.skeleton.nodes.push([0, 0]); })).toBeNull();
  });
  it('mil enlaces retorcidos: o null o una marca de verdad, nunca una excepción', () => {
    const rng = rand(9), r = make('Pollo');
    for (let k = 0; k < 1000; k++) { const c = structuredClone(r); c.skeleton.nodes = c.skeleton.nodes.map(() => [Math.round((rng() * 5 - 2.5) * 500) / 500, Math.round(-rng() * 1200) / 500]); if (k % 2) c.skeleton.chains[1].ids[1] = Math.floor(rng() * c.skeleton.nodes.length); if (k % 10) { const d = decode(encode({ ...c, genes: c.genes })); if (d) expect(Number.isFinite(d.mark)).toBe(true); } }
  }, 30000);
  it('limpia el nombre', () => { const r = make(); r.name = 'a\u0000b\u202Ec<b>'; expect(decode(encode(r))!.name).toBe('abc<b>'); });
});

it('un bicho con muchísimas patas también cabe en un enlace', () => {
  const line = (x: number): [number, number][] => Array.from({ length: 8 }, (_, k) => [x, 115 + k * 16]), body = Array.from({ length: 30 }, (_, k): [number, number] => [300 + 150 * Math.cos(k / 29 * 6.28), 100 + 40 * Math.sin(k / 29 * 6.28)]);
  const { skeleton } = sketch([body, ...Array.from({ length: 25 }, (_, i) => line(160 + i * 11.6))])!, r = rig(skeleton)!, genes = randomGenes(r, rand(3)); expect(skeleton.chains.length).toBeGreaterThan(24);
  const d = decode(encode({ skeleton, genes, world: 'luna', name: 'Peine', skin: 0, gens: 3 }))!; expect(d).not.toBeNull(); expect(d.skeleton).toEqual(skeleton); expect(d.genes).toEqual(genes);
});
