import { beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLES } from '../src/core/examples';
import { rig } from '../src/core/rig';
import { sketch, type Edit } from '../src/core/skeleton';
import { kinship, restore, revert, store, tweak, type Creature } from '../src/ui/creatures';
import { rand, randomGenes } from './util';

const box = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
beforeEach(() => box.clear());

const dog = (edits: Edit[] = [], extra: [number, number][][] = []) => ({ size: [400, 300] as [number, number], strokes: [...EXAMPLES.Perro, ...extra], edits, skeleton: sketch([...EXAMPLES.Perro, ...extra], edits)!.skeleton });
const moved = () => { const v = sketch(EXAMPLES.Perro)!.view.raw, p = v[v.length - 1]; return dog([{ from: p, to: [p[0] - 15, p[1] - 10] }]); };
function creature(): Creature {
  const d = dog(), g = randomGenes(rig(d.skeleton)!, rand(1));
  return { ...d, id: 'a', name: 'Paco', skin: 'uva', world: 'luna', before: null, touched: 5, memories: { luna: { mind: g, first: g, record: 12.5, gens: 40, tries: 900 } } };
}

describe('retocar', () => {
  it('distingue mismo cuerpo, retoque y cuerpo nuevo', () => {
    expect(kinship(dog().skeleton, dog().skeleton)).toBe('same');
    expect(kinship(dog().skeleton, moved().skeleton)).toBe('tweaked');
    expect(kinship(dog().skeleton, dog([], [[[200, 175], [200, 200], [200, 250]]]).skeleton)).toBe('new');
  });
  it.each(Object.keys(EXAMPLES))('%s: mover cualquier punto deja las mismas conexiones para el cerebro', name => {
    const base = sketch(EXAMPLES[name])!, a = rig(base.skeleton)!;
    for (const p of base.view.raw) for (const [dx, dy] of [[-30, 12], [26, -22]]) {
      const b = rig(sketch(EXAMPLES[name], [{ from: p, to: [p[0] + dx, p[1] + dy] }])!.skeleton)!;
      expect([[...b.ja], [...b.jm], [...b.jb], b.genes, b.tilt.slice(0, 2)]).toEqual([[...a.ja], [...a.jm], [...a.jb], a.genes, a.tilt.slice(0, 2)]);
    }
  });
  it('conserva lo aprendido, pone el récord a cero y permite volver', () => {
    const c = creature(), old = structuredClone(c); tweak(c, moved());
    expect(c.memories.luna!.mind).toEqual(old.memories.luna!.mind); expect(c.memories.luna!.record).toBe(0); expect(c.before!.memories.luna!.record).toBe(12.5);
    revert(c); expect(c).toEqual(old);
  });
});
describe('guardar', () => {
  it('guarda varios, con su versión anterior, y los recupera igual', () => {
    const a = creature(), b = { ...creature(), id: 'b', name: 'Turbo' }; tweak(b, moved());
    store({ open: 'b', draft: null, list: [a, b] }); const r = restore();
    expect(r.open).toBe('b'); expect(r.list.map(c => c.name).sort()).toEqual(['Paco', 'Turbo']);
    expect(r.list.find(c => c.id === 'b')!.memories).toEqual(b.memories); expect(r.list.find(c => c.id === 'b')!.before!.skeleton).toEqual(b.before!.skeleton);
  });
  it('un bicho estropeado no se lleva a los demás', () => {
    store({ open: null, draft: null, list: [creature()] }); const s = JSON.parse(box.get('bicho:2')!);
    s.list.push({ id: 'x' }, { ...s.list[0], id: 'y', memories: { luna: { mind: 5 } } }); box.set('bicho:2', JSON.stringify(s));
    expect(restore().list.map(c => c.id)).toEqual(['a']); box.set('bicho:2', '{roto'); expect(restore().list).toEqual([]);
  });
  it('trae el bicho de la versión anterior del juego', () => {
    store({ open: null, draft: null, list: [creature()] }); const c = JSON.parse(box.get('bicho:2')!).list[0]; box.clear();
    box.set('bicho:1', JSON.stringify({ size: c.size, strokes: c.strokes, edits: [], name: 'Croqueta', skin: 'lima', memories: c.memories, body: JSON.stringify(c.skeleton) }));
    const r = restore(); expect(r.list[0].name).toBe('Croqueta'); expect(r.open).toBe(r.list[0].id); expect(r.list[0].memories.luna!.record).toBe(12.5);
  });
});

describe('guardar la familia', () => {
  const kin = (c: Creature) => c.memories.luna!.family = [1, 2].map(i => ({ gen: i, group: i, kind: 'cambio' as const, changed: 4, mate: null, distance: i * 3, genes: c.memories.luna!.mind }));
  it('vuelve igual, y si está estropeada se pierde ella y no el bicho', () => {
    const c = creature(); kin(c); store({ open: 'a', draft: null, list: [c] }); expect(restore().list[0].memories).toEqual(c.memories);
    box.set('bicho:2', box.get('bicho:2')!.replace('"family":[{', '"family":[{"genes":"@@"},{')); const r = restore().list[0]; expect(r.memories.luna!.mind).toEqual(c.memories.luna!.mind); expect(r.memories.luna!.family).toBeUndefined();
  });
  it('al retocar el cuerpo empieza una nueva, y al volver se recupera', () => { const c = creature(), f = kin(c); tweak(c, moved()); expect(c.memories.luna!.family).toBeUndefined(); revert(c); expect(c.memories.luna!.family).toEqual(f); });
  it('si no caben, se guardan los bichos sin ellas', () => {
    const c = creature(); kin(c); const set = localStorage.setItem; localStorage.setItem = (k: string, v: string) => { if (v.includes('"family"')) throw new Error('lleno'); set(k, v); };
    try { expect(store({ open: 'a', draft: null, list: [c] })).toBe(true); expect(restore().list[0].memories.luna!.record).toBe(12.5); } finally { localStorage.setItem = set; }
  });
});
