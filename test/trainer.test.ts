import { beforeEach, expect, it, vi } from 'vitest';
import { Trainer } from '../src/train/trainer';

class Fake { static all: Fake[] = []; sent: any[] = []; onmessage: any; constructor() { Fake.all.push(this); } postMessage(m: any) { this.sent.push(m); } terminate() {} }
beforeEach(() => { Fake.all = []; vi.stubGlobal('Worker', Fake); vi.stubGlobal('navigator', { hardwareConcurrency: 2 }); vi.stubGlobal('matchMedia', () => ({ matches: false })); });
const lastRun = () => Fake.all[0].sent.filter(m => 'run' in m).at(-1);
const gen = (n: number, fitness: number) => Fake.all[0].onmessage({ data: { gen: n, size: 48, genes: new Float32Array([n]), fitness, distance: fitness, sample: [] } });

it('descansa si lleva mucho rato sin mejorar y se puede despertar', () => {
  const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' });
  for (let i = 1; i <= 20; i++) gen(i, i);
  for (let i = 21; i <= 1219; i++) gen(i, 20.1);
  expect(t.asleep).toBe(false); gen(1220, 20.2); expect(t.asleep).toBe(true); expect(lastRun()).toEqual({ run: false });
  t.run(false); t.run(true); expect(lastRun()).toEqual({ run: false }); // volver a la pestaña no lo despierta
  t.wake(); expect(lastRun()).toEqual({ run: true }); expect(t.asleep).toBe(false);
});
it('una mejora de verdad aplaza el descanso', () => {
  const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' });
  for (let i = 1; i <= 1100; i++) gen(i, 5);
  gen(1101, 7); for (let i = 1102; i <= 2200; i++) gen(i, 7); expect(t.asleep).toBe(false);
});
it('un grupo atascado conoce al campeón y, si ni así mejora, empieza de cero; el primero nunca', () => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 4 }); const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' }); expect(t.groups).toBe(2);
  const tell = (k: number, n: number, fitness: number) => Fake.all[k].onmessage({ data: { gen: n, size: 48, genes: new Float32Array([n]), fitness, distance: fitness, sample: [] } });
  const kinds = (k: number) => Fake.all[k].sent.map(m => Object.keys(m)[0]).filter(x => x === 'migrant' || x === 'renew');
  tell(0, 1, 10); tell(1, 1, 4); for (let n = 2; n <= 25; n++) { tell(0, n, 10); tell(1, n, 4); } expect(kinds(1)).toEqual([]);
  tell(1, 26, 4); expect(kinds(1)).toEqual(['migrant']); tell(1, 27, 9);
  for (let n = 28; n <= 51; n++) tell(1, n, 9); expect(kinds(1)).toEqual(['migrant']); tell(1, 52, 9); expect(kinds(1)).toEqual(['migrant', 'renew']);
  expect(kinds(0)).not.toContain('renew'); expect(t.best!.distance).toBe(10);
});
it('guarda a cada campeón para poder volver a verlo', () => {
  const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' });
  gen(1, 1); gen(2, 1); gen(3, 4); gen(3, 5); gen(4, 2);
  expect(t.champions.map(c => [c.gen, c.distance])).toEqual([[1, 1], [3, 5]]); expect(t.champions.at(-1)).toBe(t.best);
});
it('avisa si un hilo no arranca', () => { const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' }); expect(t.broken).toBe(false); (Fake.all[0] as any).onerror(); expect(t.broken).toBe(true); });
