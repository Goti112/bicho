import { T } from '../i18n';
import type { Rig } from './rig';

export interface Limb { name: string; leg: boolean; ids: number[] } // de la raíz a la punta
export interface Anatomy { limbs: Limb[]; joints: { limb: number; name: string }[]; senses: string[] }

/** Pone nombre a las partes de cualquier garabato: patas de atrás adelante, cola, cuello, antenas... */
export function anatomy(r: Rig): Anatomy {
  const { nodes, chains } = r.sk, shared = (id: number, own: number) => chains.some((c, i) => i !== own && c.ids.includes(id));
  const loops = new Set(chains.flatMap(c => c.closed ? c.ids : [])), middle = nodes.reduce((s, p) => s + p[0], 0) / nodes.length;
  const limbs: Limb[] = [];
  chains.forEach((c, i) => {
    if (c.closed) return;
    const ids = !shared(c.ids[0], i) && shared(c.ids[c.ids.length - 1], i) ? [...c.ids].reverse() : [...c.ids], tip = ids[ids.length - 1];
    const alone = !ids.some(id => shared(id, i)), leg = !alone && !r.flat && !shared(tip, i) && -nodes[tip][1] < 0.25 * r.height;
    limbs.push({ ids, leg, name: alone ? T.body : leg ? T.leg : loops.has(ids[0]) && loops.has(tip) ? T.neck : nodes[tip][0] < middle ? T.tail : T.feeler });
  });
  limbs.sort((a, b) => Number(b.leg) - Number(a.leg) || nodes[a.ids[0]][0] - nodes[b.ids[0]][0] || nodes[a.ids[a.ids.length - 1]][0] - nodes[b.ids[b.ids.length - 1]][0]);
  const total = new Map<string, number>(), count = new Map<string, number>();
  for (const l of limbs) total.set(l.name, (total.get(l.name) ?? 0) + 1);
  for (const l of limbs) if (l.leg || total.get(l.name)! > 1) { const n = (count.get(l.name) ?? 0) + 1; count.set(l.name, n); l.name += ` ${n}`; }

  const joints = Array.from({ length: r.J }, (_, j) => {
    const m = r.jm[j], b = r.jb[j];
    let limb = limbs.findIndex(l => l.ids.some((id, k) => (id === m && l.ids[k + 1] === b) || (id === b && l.ids[k + 1] === m)));
    if (limb < 0) { limb = limbs.findIndex(l => l.name === T.head); if (limb < 0) limb = limbs.push({ name: T.head, leg: false, ids: [m] }) - 1; }
    const l = limbs[limb], k = l.ids.indexOf(m);
    const part = l.name === T.head ? T.nape : l.name.startsWith(T.body) ? T.vertebra(k) : l.leg ? T.legParts[k] ?? T.toe(k - 2) : T.parts[k] ?? T.section(k + 1);
    return { limb, name: `${part} · ${l.name}` };
  });
  return { limbs, joints, senses: [...T.senses, ...joints.map(j => T.angle(j.name[0].toLowerCase() + j.name.slice(1)))] };
}
/** Qué une cada gen: [origen, destino] en palabras. */
export function describeGene(k: number, r: Rig, a: Anatomy, hidden: number): string {
  if (k === r.genes - 1) return T.clock;
  const first = (r.IN + 1) * hidden;
  if (k < first) { const h = Math.floor(k / (r.IN + 1)), i = k % (r.IN + 1); return i === r.IN ? T.bias(T.neuron(h + 1)) : T.toNeuron(a.senses[i], h + 1); }
  const j = Math.floor((k - first) / (hidden + 1)), h = (k - first) % (hidden + 1); return h === hidden ? T.bias(a.joints[j].name) : `${T.neuron(h + 1)} → ${a.joints[j].name}`;
}
