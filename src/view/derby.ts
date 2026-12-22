import { type Rig } from '../core/rig';
import { DT, Sim } from '../core/sim';
import { WORLDS, type WorldId } from '../core/worlds';
import type { Skin } from './palettes';
import type { Camera, Renderer } from './renderer';
import type { Label } from './stage';

export interface Entrant { name: string; rig: Rig; genes: Float32Array; skin: Skin }
export interface Place { name: string; css: string; x: number }
const STEPS = 600, FADE = 0.4;

/** Todos tus bichos a la vez, 10 segundos, y la cámara con quien va en cabeza. */
export class Derby {
  readonly lead = null; readonly inset = { right: 0, bottom: 0 }; done = false;
  private readonly runners: { of: Entrant; sim: Sim; mark: number; speed: number; last: number }[];
  private owed = 0; private clock = 0; private cam = { x: 0, y: 0 }; private span = 5.2;
  constructor(readonly world: WorldId, all: Entrant[]) {
    const w = WORLDS[world]; this.runners = all.map(of => { const sim = new Sim(of.rig, of.genes, w); return { of, sim, mark: 0, speed: 0, last: sim.center()[0] }; });
  }
  update(dt: number) {
    this.clock += dt; this.owed += dt * (this.done ? 0.12 : 1);
    for (let n = 0; this.owed >= DT; n++) {
      if (n === 4) { this.owed = 0; break; }
      this.owed -= DT;
      for (const r of this.runners) { r.sim.step(); const x = r.sim.center()[0]; r.speed += ((x - r.last) / DT - r.speed) * 0.1; r.last = x; if (!this.done) r.mark = x; }
      if (this.runners[0].sim.frame >= STEPS) this.done = true;
    }
    const xs = this.runners.map(r => r.last), top = Math.max(...xs), k = 1 - Math.exp(-dt * 3), ground = WORLDS[this.world];
    this.span += (Math.min(9.5, Math.max(5.2, top - Math.min(...xs) + 3)) - this.span) * k; this.cam.x += (top - this.cam.x) * k * 1.6; this.cam.y += (ground.ground(top) - this.cam.y) * k;
  }
  ranking(): Place[] { return this.runners.map(r => ({ name: r.of.name, css: r.of.skin.css, x: r.mark })).sort((a, b) => b.x - a.x); }
  camera(w: number, h: number): Camera { return { x: this.cam.x, y: this.cam.y, scale: Math.min(w / this.span, h / 3.9), ax: w * 0.66, ay: h * (w < 640 ? 0.68 : 0.74) }; }
  draw(r: Renderer, time: number): Label[] {
    const cam = this.camera(r.width, r.height), labels: Label[] = [], ground = WORLDS[this.world], half = r.width / cam.scale; r.fade = Math.max(0, 1 - this.clock / FADE);
    r.begin(cam, time, true);
    // el que va en cabeza, delante de todos
    [...this.runners].sort((a, b) => a.last - b.last).forEach(({ of, sim, speed }, i) => {
      if (Math.abs(sim.center()[0] - this.cam.x) > half) return;
      const [x, y] = sim.center(), happy = Math.max(0, Math.min(1, speed / 3 - 0.15));
      r.creature(of.rig, sim.x, sim.y, cam, { blink: (time + i * 0.7) % 3.4 < 0.12 ? 0.05 : 1, sad: speed < 0.2 && this.clock > 3 ? 0.8 : 0, mouth: happy, lookX: 1, lookY: 0, activity: sim.output, skin: of.skin });
      labels.push({ x, y: y - of.rig.height * 0.7 - 0.12, text: of.name, color: '#ffffff', size: 16 });
    });
    r.end();
    // si dos nombres se pisan, se queda el de quien va delante
    for (let i = labels.length - 2; i >= 0; i--) if (labels.slice(i + 1).some(o => Math.abs(o.x - labels[i].x) * cam.scale < (o.text.length + labels[i].text.length) * 4.6 + 8 && Math.abs(o.y - labels[i].y) * cam.scale < 20)) labels.splice(i, 1);
    for (let m = Math.ceil(this.cam.x - half); m < this.cam.x + half; m++) labels.push({ x: m, y: ground.ground(m), text: m % 5 ? '' : `${m} m`, color: '#ffffffb0', size: 16, tick: m % 5 ? 6 : 12 });
    return labels;
  }
}
