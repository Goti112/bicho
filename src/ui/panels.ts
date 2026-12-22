import { HIDDEN } from '../core/rig';
import type { Sim } from '../core/sim';

function prepare(c: HTMLCanvasElement) {
  const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
}
/** La marca generación a generación, desde lo que hizo al nacer (rosa) hasta la mejor (amarillo). */
export function drawGraph(c: HTMLCanvasElement, past: number[], birth: number) {
  const { g, w, h } = prepare(c); if (!past.length) return; const history = [birth, ...past];
  const top = Math.max(1, ...history), at = (i: number): [number, number] => [5 + i / (history.length - 1) * (w - 10), h - 6 - Math.max(0, history[i]) / top * (h - 12)]; g.strokeStyle = '#ffd45e'; g.lineWidth = 3; g.lineJoin = g.lineCap = 'round'; g.beginPath();
  history.forEach((_, i) => g.lineTo(...at(i))); g.stroke();
  for (const [i, color] of [[0, '#ffb3c2'], [history.indexOf(Math.max(...history)), '#ffd45e']] as const) { g.fillStyle = color; g.beginPath(); g.arc(...at(i), 4.5, 0, 7); g.fill(); }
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
