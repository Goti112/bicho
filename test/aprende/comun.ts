import { expect, it } from 'vitest';
import { EXAMPLES } from '../../src/core/examples';
import { Evo } from '../../src/core/evolve';
import { rig } from '../../src/core/rig';
import { sketch } from '../../src/core/skeleton';
import { WORLDS, type WorldId } from '../../src/core/worlds';
import { rand } from '../util';

/** Un archivo por mundo para que los entrenamientos corran en paralelo. */
export function aprende(world: WorldId) {
  const gains: number[] = [];
  it.each([5, 6, 7])('mejora con la semilla %i', seed => {
    const e = new Evo(rig(sketch(EXAMPLES.Pollo)!.skeleton)!, WORLDS[world], 32, rand(seed)), first = e.next().fitness;
    for (let i = 0; i < 14; i++) e.next();
    gains.push(e.pop[0].fitness - first);
    expect(gains[gains.length - 1]).toBeGreaterThan(0.4);
  }, 30000);
  it('la mejora media es clara', () => expect(gains.reduce((a, b) => a + b, 0) / 3).toBeGreaterThan(1));
}
