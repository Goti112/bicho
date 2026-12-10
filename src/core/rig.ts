import { atan2, wrap } from './mathx';
import type { Skeleton } from './skeleton';

export const HIDDEN = 10;
export const SENSES = 10; // reloj (4), inclinación (2), apoyo (2), cuesta (2); luego una por articulación
const MAX_JOINTS = 16;

/** Todo lo que la física necesita saber de un cuerpo, precalculado. */
export interface Rig {
  sk: Skeleton; n: number; x: Float64Array; y: Float64Array; mass: Float64Array; w: Float64Array; total: number;
  ca: Int32Array; cb: Int32Array; cl: Float64Array;              // barras: extremos y longitud
  ja: Int32Array; jm: Int32Array; jb: Int32Array; jr: Float64Array; // articulaciones: a-m-b y ángulo en reposo
  J: number; IN: number; genes: number;
  noble: number[];                    // nodos que no deberían arrastrar
  tilt: [number, number, number]; height: number; restCom: number; flat: boolean;
  headLoop: number; head: number;
}

export function rig(sk: Skeleton): Rig | null {
  const n = sk.nodes.length, X = sk.nodes.map(p => p[0]), Y = sk.nodes.map(p => p[1]);
  const mass = new Float64Array(n).fill(0.25), ca: number[] = [], cb: number[] = [], cl: number[] = [];
  const edges: { u: number; v: number; L: number; loop: number }[] = [], seen = new Set<number>();
  const len = (i: number, j: number) => Math.sqrt((X[i] - X[j]) * (X[i] - X[j]) + (Y[i] - Y[j]) * (Y[i] - Y[j]));
  const link = (i: number, j: number) => {
    const key = i < j ? i * 1000 + j : j * 1000 + i;
    if (i === j || seen.has(key)) return;
    seen.add(key); ca.push(i); cb.push(j); cl.push(Math.max(0.01, len(i, j)));
  };
  sk.chains.forEach((c, ci) => {
    const m = c.ids.length;
    for (let i = 0; i < (c.closed ? m : m - 1); i++) {
      const u = c.ids[i], v = c.ids[(i + 1) % m];
      if (u === v) continue;
      const L = len(u, v), k = c.closed ? 1.2 : 0.6;
      link(u, v); edges.push({ u, v, L, loop: c.closed ? ci : -1 });
      mass[u] += L * k; mass[v] += L * k;
    }
    if (c.closed) for (let i = 0; i < m; i++) { link(c.ids[i], c.ids[(i + 2) % m]); link(c.ids[i], c.ids[(i + (m >> 1)) % m]); }
  });
  if (!edges.length) return null;

  const ja: number[] = [], jm: number[] = [], jb: number[] = [], jr: number[] = [];
  const angle = (a: number, m: number, b: number) => {
    const ax = X[a] - X[m], ay = Y[a] - Y[m], bx = X[b] - X[m], by = Y[b] - Y[m];
    return atan2(ax * by - ay * bx, ax * bx + ay * by);
  };
  const longest = (es: typeof edges) => es.reduce((a, b) => b.L > a.L ? b : a);
  for (let i = 0; i < n; i++) {
    const inc = edges.filter(e => e.u === i || e.v === i);
    if (inc.length < 2) continue;
    const ref = inc.find(e => e.loop >= 0) ?? longest(inc), a = ref.u === i ? ref.v : ref.u, done = new Set([ref.loop]);
    for (const e of inc) {
      if (e === ref || (e.loop >= 0 && done.has(e.loop))) continue;
      if (e.loop >= 0) done.add(e.loop);
      const b = e.u === i ? e.v : e.u;
      if (b !== a && ja.length < MAX_JOINTS) { ja.push(a); jm.push(i); jb.push(b); jr.push(angle(a, i, b)); }
    }
  }
  const J = ja.length;
  if (!J) return null;

  const total = mass.reduce((a, b) => a + b, 0), height = -Math.min(...Y), width = Math.max(...X) - Math.min(...X);
  const flat = height <= 0.3 * width, loops = sk.chains.map((c, i) => ({ c, i })).filter(o => o.c.closed);
  const body = loops.flatMap(o => o.c.ids), every = X.map((_, i) => i);
  const noble = flat ? [] : [...new Set(body.length ? body.filter(i => -Y[i] > 0.12 * height) : every.filter(i => -Y[i] > 0.75 * height))];

  let headLoop = -1, score = -1e9, head = 0;
  for (const { c, i } of loops) {
    const v = c.ids.reduce((s, k) => s + X[k] - 1.5 * Y[k], 0) / c.ids.length;
    if (v > score) { score = v; headLoop = i; }
  }
  for (const i of every) if (X[i] - 2 * Y[i] > X[head] - 2 * Y[head]) head = i;
  const main = edges.find(e => e.loop >= 0) ?? longest(edges), IN = SENSES + J;
  return {
    sk, n, x: Float64Array.from(X), y: Float64Array.from(Y), mass, w: mass.map(m => 1 / m), total,
    ca: Int32Array.from(ca), cb: Int32Array.from(cb), cl: Float64Array.from(cl),
    ja: Int32Array.from(ja), jm: Int32Array.from(jm), jb: Int32Array.from(jb), jr: Float64Array.from(jr, wrap),
    J, IN, genes: IN * HIDDEN + HIDDEN + HIDDEN * J + J + 1, noble,
    tilt: [main.u, main.v, atan2(Y[main.v] - Y[main.u], X[main.v] - X[main.u])], height, flat, headLoop, head,
    restCom: every.reduce((s, i) => s - Y[i] * mass[i], 0) / total,
  };
}
