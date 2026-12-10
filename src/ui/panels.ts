import { HIDDEN } from '../core/rig';
import type { Sim } from '../core/sim';

function prepare(c: HTMLCanvasElement) {
  const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
}
export function drawGraph(c: HTMLCanvasElement, history: number[]) {
  const { g, w, h } = prepare(c); if (history.length < 2) return;
  const top = Math.max(1, ...history); g.strokeStyle = '#ffd45e'; g.lineWidth = 3; g.lineJoin = g.lineCap = 'round'; g.beginPath();
  history.forEach((v, i) => g.lineTo(3 + i / (history.length - 1) * (w - 6), h - 4 - Math.max(0, v) / top * (h - 8))); g.stroke();
}
export function drawBrain(c: HTMLCanvasElement, s: Sim) {
  const { g, w, h } = prepare(c), { IN, J } = s.rig, layers = [s.input, s.hidden, s.output];
  const at = (l: number, i: number, n: number): [number, number] => [7 + l * (w - 14) / 2, (i + 0.5) / n * h];
  const tone = (v: number, a: number) => v > 0 ? `rgba(255,212,94,${a})` : `rgba(140,200,255,${a})`;
  const wire = (l: number, i: number, n: number, j: number, m: number, v: number) => {
    const a = Math.min(0.75, Math.abs(v) * 0.3); if (a < 0.06) return;
    g.strokeStyle = tone(v, a); g.lineWidth = 0.6 + a * 1.4; g.beginPath(); g.moveTo(...at(l, i, n)); g.lineTo(...at(l + 1, j, m)); g.stroke();
  };
  let k = 0;
  for (let i = 0; i < HIDDEN; i++, k++) for (let j = 0; j < IN; j++) wire(0, j, IN, i, HIDDEN, s.genes[k++] * s.input[j]);
  for (let i = 0; i < J; i++, k++) for (let j = 0; j < HIDDEN; j++) wire(1, j, HIDDEN, i, J, s.genes[k++] * s.hidden[j]);
  layers.forEach((v, l) => v.forEach((a, i) => { const m = Math.min(1, Math.abs(a)); g.fillStyle = tone(a, 0.35 + 0.65 * m); g.beginPath(); g.arc(...at(l, i, v.length), 2 + 2.6 * m, 0, 7); g.fill(); }));
}
