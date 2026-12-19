import { atan2, cos, sin, tanh, wrap } from './mathx';
import { HIDDEN, SENSES, type Rig } from './rig';
import type { World } from './worlds';

export const DT = 1 / 60;
const SUB = 4, H = DT / SUB, MAX_V = 14 * H, SWING = 0.95;

/** Un bicho corriendo. Barras rígidas y músculos que empujan ángulos, resueltos por posición. */
export class Sim {
  readonly x: Float64Array; readonly y: Float64Array;
  private readonly px: Float64Array; private readonly py: Float64Array;
  readonly touch: Uint8Array; readonly impact: Float32Array;
  readonly input: Float64Array; readonly hidden = new Float64Array(HIDDEN); readonly output: Float64Array;
  readonly target: Float64Array; readonly angle: Float64Array;
  /** Piezas del cerebro apagadas: sentidos, neuronas y músculos, en ese orden. */
  mute: Uint8Array | null = null;
  frame = 0; phase = 0; tilt = 0; dragging = 0; effort = 0; posture = 0; lean = 0; fallen = false;
  private readonly power: number;

  constructor(readonly rig: Rig, readonly genes: Float32Array, readonly world: World) {
    this.x = rig.x.slice(); this.y = rig.y.slice(); this.px = rig.x.slice(); this.py = rig.y.slice();
    this.touch = new Uint8Array(rig.n); this.impact = new Float32Array(rig.n);
    this.input = new Float64Array(rig.IN); this.output = new Float64Array(rig.J);
    this.target = new Float64Array(rig.J); this.angle = new Float64Array(rig.J);
    this.power = 0.42 * rig.total * 9.8 * Math.max(0.4, rig.height) * H * H; // mismos músculos en todos los mundos
  }
  get time() { return this.frame * DT; }
  center(): [number, number] {
    const { n, mass, total } = this.rig; let a = 0, b = 0;
    for (let i = 0; i < n; i++) { a += this.x[i] * mass[i]; b += this.y[i] * mass[i]; }
    return [a / total, b / total];
  }

  /** Una copia de este instante: como todo es exacto, sigue haciendo lo que este habría hecho. */
  twin() {
    const t = new Sim(this.rig, this.genes, this.world);
    for (const k of ['x', 'y', 'px', 'py', 'target', 'angle', 'input', 'hidden', 'output', 'touch', 'impact'] as const) t[k].set(this[k]);
    for (const k of ['frame', 'phase', 'tilt', 'dragging', 'effort', 'posture', 'lean'] as const) t[k] = this[k];
    t.mute = this.mute; t.fallen = this.fallen; return t;
  }
  /** Un empujón de (vx, vy) m/s en el punto dado: lo que está cerca se lo lleva más, y por eso también gira. Solo se usa en pantalla, nunca al entrenar. */
  push(at: readonly [number, number], vx: number, vy: number) {
    const R = this.rig.height * 0.8 + 0.1;
    for (let i = 0; i < this.rig.n; i++) { const dx = (this.x[i] - at[0]) / R, dy = (this.y[i] - at[1]) / R, k = 0.45 + 0.75 / (1 + dx * dx + dy * dy); this.px[i] -= vx * k * H; this.py[i] -= vy * k * H; }
  }

  private think(cx: number) {
    const { rig, genes: g, input, hidden, output, world } = this, { IN, J, tilt } = rig;
    this.phase += DT * 4 * 3.141592653589793 * (1.6 + tanh(g[rig.genes - 1]));
    const p = this.phase, t = wrap(atan2(this.y[tilt[1]] - this.y[tilt[0]], this.x[tilt[1]] - this.x[tilt[0]]) - tilt[2]);
    let back = 0, front = 0;
    for (let i = 0; i < rig.n; i++) if (this.touch[i]) { if (this.x[i] < cx) back = 1; else front = 1; }
    input[0] = sin(p); input[1] = cos(p); input[2] = sin(2 * p); input[3] = cos(2 * p);
    input[4] = t; input[5] = wrap(t - this.tilt) * 6; this.tilt = t;
    input[6] = back; input[7] = front; input[8] = world.slope(cx); input[9] = world.slope(cx + 0.8);
    for (let j = 0; j < J; j++) input[SENSES + j] = this.angle[j];
    const off = this.mute; if (off) for (let i = 0; i < IN; i++) if (off[i]) input[i] = 0;
    let k = 0;
    for (let h = 0; h < HIDDEN; h++) { let s = 0; for (let i = 0; i < IN; i++) s += input[i] * g[k++]; hidden[h] = tanh(s + g[k++]); if (off && off[IN + h]) hidden[h] = 0; }
    for (let j = 0; j < J; j++) { let s = 0; for (let h = 0; h < HIDDEN; h++) s += hidden[h] * g[k++]; output[j] = tanh(s + g[k++]); if (off && off[IN + HIDDEN + j]) output[j] = 0; }
  }

  step() {
    const { rig, x, y, px, py, touch, impact, target, angle, output, world } = this;
    const { n, w, ca, cb, cl, ja, jm, jb, jr, J } = rig, bars = ca.length, fall = world.gravity * H * H, grip = world.grip, flat = !world.table;
    if (this.frame % 2 === 0) this.think(this.center()[0]);
    for (let j = 0; j < J; j++) { const d = (output[j] * SWING - target[j]) * 0.22; target[j] += d; this.effort += Math.abs(d); }
    touch.fill(0); impact.fill(0);
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) {
        let vx = (x[i] - px[i]) * 0.9992, vy = (y[i] - py[i]) * 0.9992;
        const v = vx * vx + vy * vy;
        if (v > MAX_V * MAX_V) { const k = MAX_V / Math.sqrt(v); vx *= k; vy *= k; }
        px[i] = x[i]; py[i] = y[i]; x[i] += vx; y[i] += vy + fall;
      }
      for (let j = 0; j < J; j++) {
        const a = ja[j], m = jm[j], b = jb[j];
        const ax = x[a] - x[m], ay = y[a] - y[m], bx = x[b] - x[m], by = y[b] - y[m];
        const la = ax * ax + ay * ay + 1e-4, lb = bx * bx + by * by + 1e-4;
        const th = wrap(atan2(ax * by - ay * bx, ax * bx + ay * by) - jr[j]); angle[j] = th;
        const gax = ay / la, gay = -ax / la, gbx = -by / lb, gby = bx / lb, gmx = -gax - gbx, gmy = -gay - gby;
        const W = w[a] * (gax * gax + gay * gay) + w[b] * (gbx * gbx + gby * gby) + w[m] * (gmx * gmx + gmy * gmy);
        const cap = Math.abs(th) > 1.5 ? this.power * 6 : this.power; // tope de la articulación
        let l = -(th - target[j]) * 0.35 / W; l = l > cap ? cap : l < -cap ? -cap : l;
        x[a] += w[a] * l * gax; y[a] += w[a] * l * gay; x[b] += w[b] * l * gbx; y[b] += w[b] * l * gby;
        x[m] += w[m] * l * gmx; y[m] += w[m] * l * gmy;
      }
      for (let k = 0; k < bars; k++) {
        const i = ca[k], j = cb[k], dx = x[j] - x[i], dy = y[j] - y[i], d = Math.sqrt(dx * dx + dy * dy) || 1e-9;
        const f = (d - cl[k]) / d / (w[i] + w[j]);
        x[i] += dx * f * w[i]; y[i] += dy * f * w[i]; x[j] -= dx * f * w[j]; y[j] -= dy * f * w[j];
      }
      for (let i = 0; i < n; i++) {
        const gy = flat ? 0 : world.ground(x[i]);
        if (y[i] <= gy) continue;
        const m = flat ? 0 : world.slope(x[i]), k = 1 / Math.sqrt(1 + m * m), depth = (y[i] - gy) * k; // tangente (k, m·k)
        x[i] += depth * m * k; y[i] -= depth * k;
        touch[i] = 1; if (depth > impact[i]) impact[i] = depth;
        const slip = (x[i] - px[i]) * k + (y[i] - py[i]) * m * k, max = grip * depth;
        const back = slip > max ? max : slip < -max ? -max : slip;
        x[i] -= back * k; y[i] -= back * m * k;
      }
    }
    let drag = false;
    for (const i of rig.noble) if (touch[i]) drag = true;
    if (drag && ++this.dragging > 25) this.fallen = true;
    this.lean += Math.abs(this.tilt);
    if (!rig.flat) { const [cx, cy] = this.center(), h = (world.ground(cx) - cy) / rig.restCom; this.posture += h > 1 ? 1 : h < 0 ? 0 : h; }
    this.frame++;
  }
}
