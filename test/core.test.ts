import { describe, expect, it } from 'vitest';
import * as M from '../src/core/mathx';
import { EXAMPLES } from '../src/core/examples';
import { rig } from '../src/core/rig';
import { sketch, type Pt } from '../src/core/skeleton';
import { WORLDS } from '../src/core/worlds';
import { fingerprint, rand, randomGenes } from './util';
import { Sim } from '../src/core/sim';

const make = (s: Pt[][]) => rig(sketch(s)!.skeleton)!;
const line = (x0: number, y0: number, x1: number, y1: number): Pt[] => Array.from({ length: 10 }, (_, i) => [x0 + (x1 - x0) * i / 9, y0 + (y1 - y0) * i / 9]);
const ring = (cx: number, cy: number, r: number): Pt[] => Array.from({ length: 30 }, (_, i) => [cx + r * Math.cos(i / 29 * 6.2), cy + r * Math.sin(i / 29 * 6.2)]);

describe('mathx', () => {
  it('se parece a Math', () => {
    for (let a = -20; a < 20; a += 0.037) {
      expect(Math.abs(M.sin(a) - Math.sin(a))).toBeLessThan(1e-4);
      expect(Math.abs(M.cos(a) - Math.cos(a))).toBeLessThan(1e-4);
      expect(Math.abs(M.wrap(M.atan2(Math.sin(a), Math.cos(a)) - a))).toBeLessThan(1e-4);
      expect(Math.abs(M.tanh(a) - Math.tanh(a))).toBeLessThan(0.03);
    }
  });
});

describe('esqueleto', () => {
  it.each(Object.keys(EXAMPLES))('%s sale entero y con músculos', name => {
    const r = make(EXAMPLES[name]);
    expect(r.J).toBeGreaterThan(2);
    expect(Math.max(...r.y)).toBeCloseTo(0, 2);
  });
  it('un punto o nada no es un bicho', () => { expect(sketch([[[5, 5], [6, 6]]])).toBeNull(); expect(sketch([])).toBeNull(); });
  it('un cuerpo sin patas no tiene músculos', () => expect(rig(sketch([ring(100, 100, 50)])!.skeleton)).toBeNull());
  it('aguanta 14 patas', () => {
    const r = sketch([ring(200, 100, 80), ...Array.from({ length: 14 }, (_, i) => line(140 + i * 9, 150, 60 + i * 21, 280))]);
    expect(r).not.toBeNull(); expect(rig(r!.skeleton)!.J).toBeLessThanOrEqual(16);
  });
  it('une las piezas sueltas', () => {
    const { chains, nodes } = sketch([ring(100, 100, 40), line(300, 100, 300, 250), line(400, 90, 460, 240)])!.skeleton;
    const reach = new Set([0]);
    for (let k = 0; k < nodes.length; k++) for (const c of chains) if (c.ids.some(i => reach.has(i))) c.ids.forEach(i => reach.add(i));
    expect(reach.size).toBe(nodes.length);
  });
  it('una sola línea, recta u ondulada, tiene vértebras de sobra', () => {
    for (const amp of [0, 5, 15, 40]) for (const waves of [1, 2, 3]) {
      const s: Pt[] = Array.from({ length: 60 }, (_, i) => [60 + i * 5, 240 + amp * Math.sin(i / 59 * Math.PI * 2 * waves)]), r = make([s]);
      expect(r.J).toBeGreaterThanOrEqual(3); expect(r.J).toBeLessThanOrEqual(8);
    }
  });
  it('dos patas cuyos pies se tocan siguen siendo dos patas', () => {
    const { chains } = sketch([ring(200, 100, 60), line(170, 150, 200, 260), line(230, 150, 203, 260)])!.skeleton, legs = chains.filter(c => !c.closed);
    expect(legs.length).toBe(2); expect(legs[0].ids.some(i => legs[1].ids.includes(i))).toBe(false);
  });
  it('un cuello une cuerpo y cabeza por las dos puntas', () => {
    const { chains } = sketch([ring(100, 200, 50), ring(230, 80, 25), line(140, 165, 212, 98), line(90, 245, 80, 320)])!.skeleton, inLoops = new Set(chains.filter(c => c.closed).flatMap(c => c.ids));
    expect(chains.some(c => !c.closed && inLoops.has(c.ids[0]) && inLoops.has(c.ids[c.ids.length - 1]))).toBe(true);
  });
  it('un ojo dibujado dentro no cuenta', () => {
    const body = [ring(100, 100, 50), line(80, 140, 70, 230), line(120, 140, 130, 230)];
    expect(sketch([...body, ring(110, 90, 10)])!.skeleton).toEqual(sketch(body)!.skeleton);
  });
  it('retocar mueve solo ese nodo', () => {
    const a = sketch(EXAMPLES.Pollo)!, k = a.view.raw.length - 1, p = a.view.raw[k];
    const b = sketch(EXAMPLES.Pollo, [{ from: p, to: [p[0] - 12, p[1] + 4] }])!;
    const back = (s: typeof a, i: number) => [s.skeleton.nodes[i][0] * s.view.scale + s.view.ox, s.skeleton.nodes[i][1] * s.view.scale + s.view.oy];
    expect(back(b, k)[0]).toBeCloseTo(p[0] - 12, 0);
    expect(Math.abs(back(b, 0)[0] - back(a, 0)[0])).toBeLessThan(0.6);
  });
});

describe('física', () => {
  const worlds = Object.values(WORLDS);
  it.each(worlds.map(w => [w.id, w] as const))('%s: ningún cerebro la rompe', (_, world) => {
    const rng = rand(7);
    for (const name in EXAMPLES) {
      const r = make(EXAMPLES[name]);
      for (let k = 0; k < 10; k++) {
        const s = new Sim(r, randomGenes(r, rng, k > 6 ? 4 : 1), world);
        for (let i = 0; i < 480; i++) {
          s.step();
          if (i % 20) continue;
          for (let c = 0; c < r.ca.length; c++) {
            const d = Math.hypot(s.x[r.ca[c]] - s.x[r.cb[c]], s.y[r.ca[c]] - s.y[r.cb[c]]);
            if (!(Math.abs(d - r.cl[c]) < 0.25 * r.cl[c] + 0.03)) throw new Error(`${name} barra ${c}: ${r.cl[c].toFixed(2)} → ${d.toFixed(2)}`);
          }
        }
      }
    }
  });
  it('la carrera es idéntica siempre', () => { expect(fingerprint()).toBe(fingerprint()); expect(fingerprint()).toMatchInlineSnapshot(`"8d5daadc-c236b9d2-158a058e-f13e9ad1"`); });
});

it('quedarse quieto de pie no puntúa más que avanzar y caerse', async () => {
  const { score } = await import('../src/core/evolve'), body = rig(sketch(EXAMPLES.Perro)!.skeleton)!, run = { posture: 0, lean: 0, effort: 0 };
  const still = score(body, { ...run, x: 0, posture: 600, frame: 600, fallen: false }), tries = score(body, { ...run, x: 2, posture: 150, frame: 150, fallen: true });
  expect(tries.fitness).toBeGreaterThan(still.fitness + 0.5);
});

describe('dibujos con muchas piezas', () => {
  const seg = (a: Pt, b: Pt): Pt[] => Array.from({ length: 8 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 7, a[1] + (b[1] - a[1]) * k / 7]);
  const bug = (legs: number) => [Array.from({ length: 30 }, (_, k): Pt => [300 + 150 * Math.cos(k / 29 * 6.28), 100 + 40 * Math.sin(k / 29 * 6.28)]), ...Array.from({ length: legs }, (_, i) => { const x = 160 + i * 280 / Math.max(1, legs - 1); return seg([x, 115], [x, 230]); })];
  it.each([16, 20, 25])('un ciempiés de %i patas cabe y conserva todos los pies', legs => {
    const s = sketch(bug(legs))!, r = rig(s.skeleton)!; expect(s.simple).toBe(true); expect(r.n).toBeLessThanOrEqual(40); expect(r.J).toBeGreaterThanOrEqual(Math.min(legs, 12));
    expect(s.skeleton.nodes.filter(p => Math.abs(p[1]) < 0.01).length).toBe(legs); expect(new Set(s.skeleton.nodes.map(p => p.join())).size).toBe(r.n);
  });
  it('con pocas piezas no se simplifica nada', () => { for (const e of Object.values(EXAMPLES)) expect(sketch(e)!.simple).toBe(false); expect(sketch(bug(6))!.simple).toBe(false); });
});

it('un empujón desplaza al bicho, sin romperlo, y quien no lo recibe corre igual', () => {
  const r = rig(sketch(EXAMPLES.Perro)!.skeleton)!, g = randomGenes(r, rand(5)), run = (vx: number) => { const s = new Sim(r, g, WORLDS.llano); for (let i = 0; i < 400; i++) { if (i === 120 && vx) s.push(s.center(), vx, -2); s.step(); } return s; };
  const still = run(0), back = run(-5), front = run(5); expect(back.center()[0]).toBeLessThan(still.center()[0]); expect(front.center()[0]).toBeGreaterThan(still.center()[0]); expect([...run(0).x]).toEqual([...still.x]);
  for (const s of [back, front]) for (let k = 0; k < r.ca.length; k++) expect(Math.abs(Math.hypot(s.x[r.ca[k]] - s.x[r.cb[k]], s.y[r.ca[k]] - s.y[r.cb[k]]) - r.cl[k])).toBeLessThan(0.08);
});

it('el gemelo hace exactamente lo que habría hecho el bicho sin el empujón', () => {
  const r = rig(sketch(EXAMPLES.Pollo)!.skeleton)!, g = randomGenes(r, rand(9)); for (const w of Object.values(WORLDS)) {
    const a = new Sim(r, g, w), b = new Sim(r, g, w); for (let i = 0; i < 151; i++) { a.step(); b.step(); } const t = a.twin(); a.push(a.center(), -4, -1);
    for (let i = 0; i < 300; i++) { a.step(); b.step(); t.step(); } expect([...t.x, ...t.y, ...t.hidden]).toEqual([...b.x, ...b.y, ...b.hidden]); expect([...a.x]).not.toEqual([...b.x]);
  }
});
