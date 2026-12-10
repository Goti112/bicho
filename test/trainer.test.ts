import { beforeEach, expect, it, vi } from 'vitest';
import { Trainer } from '../src/train/trainer';

class Fake { static all: Fake[] = []; sent: any[] = []; onmessage: any; constructor() { Fake.all.push(this); } postMessage(m: any) { this.sent.push(m); } terminate() {} }
beforeEach(() => { Fake.all = []; vi.stubGlobal('Worker', Fake); vi.stubGlobal('navigator', { hardwareConcurrency: 3 }); vi.stubGlobal('matchMedia', () => ({ matches: false })); });
const lastRun = () => Fake.all[0].sent.filter(m => 'run' in m).at(-1);
const gen = (n: number, fitness: number) => Fake.all[0].onmessage({ data: { gen: n, size: 48, genes: new Float32Array([n]), fitness, distance: fitness, sample: [] } });

it('avisa cuando deja de mejorar, luego descansa y se puede despertar', () => {
  const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' });
  for (let i = 1; i <= 20; i++) gen(i, i);
  for (let i = 21; i <= 89; i++) gen(i, 20.1);
  expect(t.stuck).toBe(false); gen(90, 20.2); expect(t.stuck).toBe(true); expect(t.asleep).toBe(false);
  for (let i = 91; i <= 240; i++) gen(i, 20.2);
  expect(t.asleep).toBe(true); expect(lastRun()).toEqual({ run: false });
  t.run(false); t.run(true); expect(lastRun()).toEqual({ run: false }); // volver a la pestaña no lo despierta
  t.wake(); expect(lastRun()).toEqual({ run: true }); expect(t.stuck).toBe(false);
});
it('una mejora de verdad quita el aviso', () => {
  const t = new Trainer({ skeleton: { nodes: [], chains: [] }, world: 'llano' });
  for (let i = 1; i <= 100; i++) gen(i, 5);
  expect(t.stuck).toBe(true); gen(101, 7); expect(t.stuck).toBe(false);
});
