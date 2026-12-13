// Del garabato al esqueleto. Solo se ejecuta en el dispositivo de quien dibuja; lo que se comparte es el resultado.
export type Pt = [number, number];
export interface Chain { closed: boolean; ids: number[] }
/** Nodos en metros: suelo en y=0, hacia arriba es negativo. */
export interface Skeleton { nodes: Pt[]; chains: Chain[] }
export interface Edit { from: Pt; to: Pt }
/** Cómo volver de metros a píxeles del lienzo, y dónde estaba cada nodo antes de retocarlo. */
export interface SketchView { scale: number; ox: number; oy: number; raw: Pt[] }

export const MAX_NODES = 40;
const SIZE = 1.7; // metros que mide el lado mayor de cualquier bicho

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function nearest(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
  const q: Pt = [a[0] + dx * t, a[1] + dy * t];
  return { d: dist(p, q), q };
}
function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts.slice();
  let far = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const { d } = nearest(pts[i], pts[0], pts[pts.length - 1]);
    if (d > far) { far = d; k = i; }
  }
  if (far < eps) return [pts[0], pts[pts.length - 1]];
  return simplify(pts.slice(0, k + 1), eps).slice(0, -1).concat(simplify(pts.slice(k), eps));
}
function resampleLoop(pts: Pt[], n: number): Pt[] {
  const p = pts.concat([pts[0]]), out: Pt[] = [];
  let total = 0, acc = 0;
  for (let i = 1; i < p.length; i++) total += dist(p[i - 1], p[i]);
  for (let i = 1; i < p.length && out.length < n; i++) {
    const d = dist(p[i - 1], p[i]);
    while (out.length < n && acc + d >= out.length * total / n) {
      const t = d ? (out.length * total / n - acc) / d : 0;
      out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
    }
    acc += d;
  }
  return out;
}
function inside(p: Pt, poly: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** `simple`: había demasiadas piezas y las patas van sin rodilla. */
export interface Sketch { skeleton: Skeleton; view: SketchView; simple: boolean }
export function sketch(input: Pt[][], edits: Edit[] = []): Sketch | null {
  for (const level of [0, 1, 2]) { const s = attempt(input, edits, level); if (s !== 'many') return s; }
  return null;
}
/** level 1: las líneas se quedan en un solo hueso; level 2: además, las que nacen cerca comparten cadera. */
function attempt(input: Pt[][], edits: Edit[], level: number): Sketch | 'many' | null {
  const strokes = input.filter(s => s.length > 1).slice(0, 30), snap = level > 1 ? 0.11 : 0.05;
  const all = strokes.flat();
  if (!all.length) return null;
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const S = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (S < 24) return null;

  const loops: { s: Pt[]; area: number }[] = [], opens: Pt[][] = [];
  for (const s of strokes) {
    let L = 0, A = 0;
    s.forEach((p, i) => { const q = s[(i + 1) % s.length]; A += p[0] * q[1] - q[0] * p[1]; if (i < s.length - 1) L += dist(p, q); });
    if (L < S * 0.06) continue;
    if (dist(s[0], s[s.length - 1]) < 0.2 * L && Math.abs(A / 2) / (L * L) > 0.02) loops.push({ s, area: Math.abs(A) });
    else opens.push(s);
  }
  loops.sort((a, b) => b.area - a.area);

  const P: Pt[] = [], chains: Chain[] = [], polys: Pt[][] = [], tucked = new Set<number>();
  const add = (p: Pt) => (P.push([p[0], p[1]]), P.length - 1);
  for (const { s } of loops) {
    const c: Pt = [s.reduce((a, p) => a + p[0], 0) / s.length, s.reduce((a, p) => a + p[1], 0) / s.length];
    if (polys.length >= 3 || polys.some(q => inside(c, q))) continue; // un ojo o una mancha dibujados dentro
    polys.push(s);
    chains.push({ closed: true, ids: resampleLoop(s, polys.length === 1 ? 8 : 6).map(add) });
  }
  for (const o of opens) {
    const isIn = (p: Pt) => polys.some(q => inside(p, q));
    let a = 0, b = o.length - 1;
    while (a < o.length && isIn(o[a])) a++;
    while (b > a && isIn(o[b])) b--;
    if (b - a < 1) continue;
    const s = o.slice(Math.max(0, a - 1), b + 2);
    let eps = S * 0.045, r = simplify(s, eps);
    while (r.length > 5) r = simplify(s, eps *= 1.3);
    if (!loops.length && opens.length === 1 && r.length < 5) { // solo una línea: es una serpiente, y sin vértebras no puede reptar
      for (let e = S * 0.036; r.length < 5 && e > S * 0.014; e *= 0.8) { const fine = simplify(s, e); if (fine.length <= 7) r = fine; }
      while (r.length < 6) { let k = 1; for (let i = 2; i < r.length; i++) if (dist(r[i - 1], r[i]) > dist(r[k - 1], r[k])) k = i; r.splice(k, 0, [(r[k - 1][0] + r[k][0]) / 2, (r[k - 1][1] + r[k][1]) / 2]); }
    }
    if (r.length === 2 && dist(r[0], r[1]) > S * 0.12) r = [r[0], [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2], r[1]];
    if (level && (loops.length || opens.length > 1)) r = [r[0], r[r.length - 1]];
    const ids = r.map(add);
    if (a > 0) tucked.add(ids[0]);
    if (b < o.length - 1) tucked.add(ids[ids.length - 1]);
    chains.push({ closed: false, ids });
  }
  if (!chains.length) return null;

  const swap = (from: number, to: number) => { for (const c of chains) c.ids = c.ids.map(i => i === from ? to : i); };
  // cada línea se pega por su raíz; la otra punta solo se pega a un cuerpo, para no soldar dos pies que se tocan
  const target = (c: Chain, last: boolean) => {
    const id = c.ids[last ? c.ids.length - 1 : 0];
    let best: { d: number; q: Pt; k: Chain; i: number; u: number; v: number } | null = null;
    for (const k of chains) if (k !== c) {
      const n = k.ids.length;
      for (let i = 0; i < (k.closed ? n : n - 1); i++) {
        const u = k.ids[i], v = k.ids[(i + 1) % n], r = nearest(P[id], P[u], P[v]);
        if (!best || r.d < best.d - 1e-9 || (k.closed && !best.k.closed && r.d < S * 0.09)) best = { ...r, k, i, u, v };
      }
    }
    return best && best.d <= (tucked.has(id) ? S : S * 0.09) ? best : null;
  };
  for (const c of chains) if (!c.closed) {
    const rank = (last: boolean) => { const t = target(c, last); return !t ? 9 : (tucked.has(c.ids[last ? c.ids.length - 1 : 0]) ? 0 : t.k.closed ? 1 : 2) + t.d / S; };
    let rooted = false;
    for (const last of rank(true) < rank(false) ? [true, false] : [false, true]) {
      const id = c.ids[last ? c.ids.length - 1 : 0], other = c.ids[last ? 0 : c.ids.length - 1];
      if (chains.some(k => k !== c && k.ids.includes(id))) { rooted = true; continue; } // ya se pegó otra línea aquí
      const best = target(c, last);
      if (!best || (rooted && !best.k.closed)) continue;
      let to = dist(best.q, P[best.u]) < S * snap ? best.u : dist(best.q, P[best.v]) < S * snap ? best.v : -1;
      if (to === other || to === id) continue;
      if (to < 0) { to = add(best.q); best.k.ids.splice(best.i + 1, 0, to); }
      swap(id, to); rooted = true;
    }
  }
  for (;;) { // piezas sueltas: se unen por donde estén más cerca
    const root = new Map<number, number>();
    const find = (i: number): number => { const r = root.get(i) ?? i; return r === i ? i : find(r); };
    for (const c of chains) for (const i of c.ids) root.set(find(i), find(c.ids[0]));
    const ids = [...new Set(chains.flatMap(c => c.ids))];
    let b: { d: number; i: number; j: number } | null = null;
    for (const i of ids) for (const j of ids) if (i < j && find(i) !== find(j)) {
      const d = dist(P[i], P[j]);
      if (!b || d < b.d) b = { d, i, j };
    }
    if (!b) break;
    if (b.d < S * 0.07) swap(b.j, b.i); else chains.push({ closed: false, ids: [b.i, b.j] });
  }

  const used = [...new Set(chains.flatMap(c => c.ids))];
  if (used.length > MAX_NODES) return 'many';
  if (used.length < 3) return null;
  const at = new Map(used.map((u, i) => [u, i]));
  const raw = used.map(u => P[u]), px: Pt[] = raw.map(p => [p[0], p[1]]);
  for (const e of edits) {
    let k = -1, d = S * 0.04;
    raw.forEach((p, i) => { const q = dist(p, e.from); if (q < d) { d = q; k = i; } });
    if (k >= 0) px[k] = [e.to[0], e.to[1]];
  }
  const X = px.map(p => p[0]), Y = px.map(p => p[1]);
  const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  const scale = Math.max(x1 - x0, y1 - y0) / SIZE, ox = (x0 + x1) / 2, oy = y1;
  const mm = (v: number) => Math.round(v * 500) / 500 + 0;
  const skeleton: Skeleton = {
    nodes: px.map(p => [mm((p[0] - ox) / scale), mm((p[1] - oy) / scale)]),
    chains: chains.map(c => ({ closed: c.closed, ids: c.ids.map(i => at.get(i)!).filter((v, i, a) => i === 0 || v !== a[i - 1]) })).filter(c => c.ids.length > 1),
  };
  return { skeleton, view: { scale, ox, oy, raw }, simple: level > 0 };
}
