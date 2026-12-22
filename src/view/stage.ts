import { count, decimal, T } from '../i18n';
import type { Rig } from '../core/rig';
import { DT, Sim } from '../core/sim';
import { Recovery } from '../core/tough';
import { WORLDS, type WorldId } from '../core/worlds';
import { childhood } from '../ui/family';
import type { Sound } from '../ui/sound';
import { PAST, type Skin } from './palettes';
import type { Camera, Renderer } from './renderer';

const ROUND = 10, FADE = 0.4, FINISH = 1.5, RUSH = 3; // RUSH: a qué velocidad se ve la infancia
interface Bubble { x: number; y: number; vx: number; vy: number; life: number; r: number }
export interface Label { x: number; y: number; text: string; color: string; size: number; tick?: number; pole?: number; pin?: boolean }
/** Sin atribuirlo al retoque: el nuevo también ha entrenado más. */
export const versus = (d: number) => Math.abs(d) < 0.05 ? T.tie : d > 0 ? T.ahead(metres(d)) : T.behind(metres(-d));
export const metres = (v: number) => decimal(Math.max(0, v));

/** De dónde salen los cerebros: del entrenamiento, o de un bicho que ya viene enseñado. */
export interface Source { best: { genes: Float32Array; line?: { gen: number; group: number }[] } | null; ready: boolean; gen: number; champions?: Kid[]; sample(n: number): Float32Array[] }
/** Uno de los que fueron en cabeza mientras aprendía. */
export interface Kid { genes: Float32Array; distance: number; gen: number }
export interface Foe { rig: Rig; genes: Float32Array; name: string; skin: Skin }
/** Lo que se ve correr: rondas de 10 s con lo mejor aprendido hasta ese momento. */
export class Stage {
  lead: Sim | null = null; gen = 1; record = 0; x = 0; private where = 0;
  /** Encuadre propio (vídeo): metros de ancho y a qué altura queda el suelo. */
  shot: { wide: number; floor: number } | null = null;
  inset = { right: 0, bottom: 0 }; xray = false; onTick: ((s: Sim) => void) | null = null; onRound: (() => void) | null = null; /** Ha acabado una ronda normal, sin experimentos ni empujones. */ onFinish: (() => void) | null = null;
  /** Experimento en marcha: un cerebro con piezas apagadas contra el entero, o un campeón antiguo (era) contra el de ahora. */
  trial: { genes: Float32Array; against: Float32Array; mute: Uint8Array | null; era: number } | null = null; trialDelta: number | null = null;
  options = { clones: true, first: true, slow: false }; first: Float32Array | null;
  rival: { rig: Rig; genes: Float32Array } | null; delta: number | null = null; // el cuerpo de antes del retoque y cuánto le saca este
  /** El rival de un reto y lo que se le ha sacado: en la última ronda y en la mejor. */
  foe: Foe | null = null; foeDelta: number | null = null; foeBest = -Infinity;
  private clones: Sim[] = []; private ghost: Sim | null = null; private debut = true; private zoom = 1; private adapted = false; // la primera ronda tras un retoque usa el cerebro sin adaptar: no cuenta
  private t = 0; private length = ROUND; private owed = 0; private top = 0; private told = false; private finish = 0; private clock = 0;
  private speed = 0; private sad = 0; private bubbles: Bubble[] = []; private cam = { x: 0, y: 0 };

  constructor(readonly rig: Rig, readonly world: WorldId, private trainer: Source, private skin: Skin, private past: { mind?: Float32Array; first?: Float32Array; gens: number; record: number; rival?: { rig: Rig; genes: Float32Array } },
    private sound: Sound, private say: (text: string, ms: number) => void) { this.first = past.first ?? null; this.record = past.record; this.rival = past.rival ?? null; }

  /** La etapa de su infancia que se está viendo: lo que el entrenamiento hizo en segundos, contado despacio y una sola vez. */
  kid: Kid | null = null; private young: Kid[] = []; private newborn = false; private born: number | null = null;
  /** Metros que hizo su primer cerebro en una ronda entera. */
  get birth() {
    if (this.born === null) { if (!this.first) return 0; const s = new Sim(this.rig, this.first, WORLDS[this.world]); for (let i = 0; i < ROUND * 60; i++) s.step(); this.born = Math.max(0, s.center()[0]); }
    return this.born;
  }
  skip() { if (this.kid) { this.young = []; this.next(); } }
  private get rest() { return this.kid ? 1 : FINISH; }
  private root = '';
  next() {
    const { trainer, rig } = this, world = WORLDS[this.world];
    if (!trainer.best) return;
    this.record = this.mark; this.adapted = !this.debut;
    const debut = this.debut, seed = this.past.mind, trial = this.trial;
    if (trial) { this.young = []; this.newborn = false; } else if (debut) this.newborn = !this.past.gens; else if (this.newborn) { this.newborn = false; this.young = childhood(trainer.champions ?? [], this.birth); }
    const kid = this.kid = debut || trial ? null : this.young.shift() ?? null, sample = trial || kid ? [] : trainer.sample(18);
    // el estreno es un cerebro cualquiera, no el mejor de la tanda: así se ve de dónde sale
    const genes = trial ? trial.genes : debut ? seed ?? sample[0] : (kid ?? trainer.best).genes; this.debut = false; this.first ??= genes;
    this.gen = trial?.era ? trial.era : this.past.gens + (debut ? (this.past.gens ? 0 : 1) : (kid ?? trainer).gen);
    const from = trainer.best.line?.[0], root = from ? `${from.gen}/${from.group}` : '', heir = !debut && !trial && !kid && !!this.root && root !== this.root && from!.gen > 1; if (!trial) this.root = root;
    this.lead = new Sim(rig, genes, world); const rival = this.rival;
    if (trial?.mute) this.lead.mute = trial.mute; this.experimenting = !!trial;
    this.ghost = trial ? new Sim(rig, trial.against, world) : this.foe && !kid ? new Sim(this.foe.rig, this.foe.genes, world) : rival ? new Sim(rival.rig, rival.genes, world) : genes === this.first ? null : new Sim(rig, this.first, world);
    this.clones = sample.filter(g => g !== genes).map(g => new Sim(rig, g, world));
    this.shove = this.twin = this.react = null; this.t = this.owed = this.top = this.speed = this.sad = 0; this.told = false; this.finish = this.clock = 0; this.length = debut && !this.past.gens ? 6 : ROUND;
    this.x = this.where = this.lead.center()[0]; this.cam.x = this.x; this.cam.y = world.ground(this.x);
    this.say(trial ? trial.mute ? T.brainTrial : T.ranLike(trial.era) : heir ? T.newFamily : !debut ? T.gen(count(this.gen)) : rival ? T.tryRetouch : this.past.gens ? this.record > 1 ? T.resumeBest(metres(this.record)) : T.resume : seed ? T.knew : T.newborn, debut ? 2600 : heir ? 2200 : 1300);
    if (debut) this.sound.born();
    this.onRound?.();
  }

  update(dt: number) {
    if (!this.lead) { if (this.trainer.ready) this.next(); return; }
    this.clock += dt;
    // al acabar, la marca se queda clavada y el bicho sigue a cámara lenta
    if (this.t >= this.length) { if (!this.finish) this.close(); if (!this.aiming) this.finish += dt; }
    this.owed += dt * (this.finish || this.aiming ? 0.12 : this.options.slow ? 0.25 : this.kid ? RUSH : 1);
    for (let n = 0; this.owed >= DT; n++) {
      if (n === (this.kid ? 8 : 4)) { this.owed = 0; break; } // si el equipo no llega, va más lento en vez de atragantarse
      this.owed -= DT; this.tick();
    }
    for (const b of this.bubbles) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 1.8 * dt; b.vy += (this.world === 'luna' ? 0.9 : b.vy > -0.35 ? -0.8 : 1.2) * dt; b.life -= dt * 0.8; }
    this.bubbles = this.bubbles.filter(b => b.life > 0);
    const k = 1 - Math.exp(-dt * 5), world = WORLDS[this.world], y = this.lead.center()[1], g = world.ground(this.where);
    this.cam.x += (this.where + 0.5 - this.cam.x) * k; this.cam.y += (Math.min(g, y + this.rig.height * 1.3) - this.cam.y) * k * 0.7;
    const air = Math.max(0, g - y - this.rig.height), wide = Math.max(0.72, 1 - 0.09 * air - 0.02 * Math.min(4, Math.max(0, this.speed)));
    this.zoom += (wide - this.zoom) * k * 0.5;
    if (this.finish > this.rest) this.next();
  }
  /** La mejor marca, contando la ronda en curso. */
  get mark() { return this.experimenting ? this.record : Math.max(this.record, this.top); }
  private experimenting = false;
  /** Apaga piezas del cerebro que está corriendo (o null para dejarlo entero) y repite la carrera. */
  experiment(mute: Uint8Array | null) {
    if (!this.lead) return;
    const genes = this.trial?.genes ?? this.lead.genes; this.record = this.mark; this.trial = mute ? { genes, against: genes, mute, era: 0 } : null; this.trialDelta = null; this.next();
  }
  /** Vuelve a correr un campeón antiguo contra el mejor de ahora. */
  rewind(genes: Float32Array, era: number) {
    if (!this.lead || !this.trainer.best) return;
    this.record = this.mark; this.trial = { genes, against: this.trainer.best.genes, mute: null, era }; this.trialDelta = null; this.next();
  }
  /** Empujón en marcha: cuándo fue, a qué ritmo iba y desde cuándo vuelve a andar. La ronda ya no cuenta para nada. */
  /** El mismo bicho en la misma ronda, pero sin el empujón, y cuánto se ha apartado de él cada pieza del cerebro en el segundo siguiente. */
  twin: Sim | null = null; react: Float32Array | null = null;
  private shove: { t: number; watch: Recovery; told: boolean } | null = null; pushes = 0;
  get pushed() { return !!this.shove; }
  /** ¿Se puede empujar ahora? En los experimentos no: falsearía la comparación. */
  get pushable() { return !!this.lead && !this.trial && !this.kid; }
  /** Mientras se apunta, el tiempo va despacio. */
  aiming = false;
  push(at: readonly [number, number], vx: number, vy: number) {
    if (!this.pushable) return false;
    const s = this.lead!, hard = Math.hypot(vx, vy); this.twin ??= s.twin(); this.react = new Float32Array(s.rig.IN + s.hidden.length + s.rig.J); s.push(at, vx, vy); this.pushes++;
    this.shove = { t: s.frame / 60, watch: new Recovery(s.frame / 60, this.shove?.watch.before ?? this.speed), told: false };
    this.length = Math.max(this.length, Math.min(30, s.frame / 60 + 4)); // que dé tiempo a ver si se levanta
    this.finish = 0; this.sound.push(hard); const a = Math.atan2(vy, vx);
    for (let k = 0; k < 26 && this.bubbles.length < 260; k++) { const b = a + (Math.random() - 0.5) * 1.5, v = hard * (0.25 + Math.random() * 0.6); this.bubbles.push({ x: at[0], y: at[1], vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: 0.5 + Math.random() * 0.5, r: 0.012 + Math.random() * 0.026 }); }
    return true;
  }
  private compare(a: Sim, b: Sim) { let k = 0; for (const [p, q] of [[a.input, b.input], [a.hidden, b.hidden], [a.output, b.output]]) for (let i = 0; i < p.length; i++) this.react![k++] += Math.abs(p[i] - q[i]) / 60; }
  private recover(s: Sim) {
    const p = this.shove!; if (p.told) return; const took = p.watch.check(s, this.speed); if (took === null) return; p.told = true;
    this.say(took < 0 ? p.watch.before < 0.4 ? T.cantGetUp : T.staysDown : took < 0.35 ? T.unmoved : T.recovered(metres(took)), 1500);
  }
  /** Generaciones de sesiones anteriores. */
  get base() { return this.past.gens; }
  private close() {
    if (!this.shove && !this.trial && !this.kid && this.adapted) this.onFinish?.();
    if (this.shove) { const d = this.x - this.twin!.center()[0]; this.say(this.foe || Math.abs(d) < 0.05 ? T.pushVoid : (d < 0 ? T.pushCost : T.pushGift)(metres(Math.abs(d))), 1500); return; }
    if (this.trial && this.ghost) { this.trialDelta = this.x - this.ghost.center()[0]; this.say((this.trial.mute ? T.versusWhole : T.versusNow)(metres(this.x), metres(this.ghost.center()[0])), 1400); return; }
    if (this.kid) { this.say(`${metres(this.x)} m`, 900); return; }
    if (this.foe && this.ghost) {
      const d = this.foeDelta = this.x - this.ghost.center()[0], first = this.foeBest <= 0 && d > 0; this.foeBest = Math.max(this.foeBest, d);
      this.say(d > 0 ? T.beatFoe(this.foe.name) : `${metres(this.x)} m. ${this.foe.name}: ${metres(this.ghost.center()[0])} m`, 1500);
      if (first) { this.sound.record(); this.party(); } return;
    }
    if (this.rival && this.ghost && this.adapted) { this.delta = this.x - this.ghost.center()[0]; this.say(`${metres(this.x)} m. ${versus(this.delta)}`, 1400); }
    else this.say(this.x - this.birth > 1 ? T.sinceBirth(metres(this.x), metres((Math.round(this.x * 10) - Math.round(this.birth * 10)) / 10)) : `${metres(this.x)} m`, 1400);
  }
  private party() {
    const [x, y] = this.lead!.center();
    for (let k = 0; k < 140; k++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 4; this.bubbles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 0.9 + Math.random() * 0.9, r: 0.015 + Math.random() * 0.04 }); }
  }
  private tick() {
    const s = this.lead!;
    s.step(); this.ghost?.step(); this.twin?.step(); if (this.twin && s.frame / 60 - this.shove!.t < 1) this.compare(s, this.twin); if (this.options.clones) for (const c of this.clones) c.step();
    this.onTick?.(s);
    const [x] = s.center(); this.speed += ((x - this.where) / DT - this.speed) * 0.1; this.where = x;
    if (this.t < this.length) { this.x = x; this.t = s.frame / 60; if (!this.shove) this.top = Math.max(this.top, x); }
    if (this.shove) this.recover(s);
    this.sad += ((s.dragging > 25 && this.speed < 0.6 ? 1 : 0) - this.sad) * 0.06;
    for (let i = 0; i < this.rig.n; i++) if (s.impact[i] > 0.004 && this.noisy(s.impact[i]) && Math.random() < s.impact[i] * 40 && this.bubbles.length < 260)
      for (let k = 0; k < 3; k++) this.bubbles.push({ x: s.x[i], y: s.y[i] - 0.02, vx: (Math.random() - 0.65) * 1.6, vy: -Math.random() * 1.3, life: 0.6 + Math.random() * 0.6, r: 0.01 + Math.random() * 0.026 });
    if (!this.told && !this.finish && !this.trial && !this.kid && !this.foe && !this.shove && this.record > 2 && x > this.record + 0.1) { this.told = true; this.say(T.newRecord, 1500); this.sound.record(); }
  }
  private noisy(force: number) { if (force > 0.008 && !this.options.slow) this.sound.step(force, this.world); return true; }
  /** 1 = tapado del todo: las rondas se funden en vez de cortar. */
  get fade() { return this.lead ? Math.max(0, 1 - this.clock / FADE, 1 - (this.rest - this.finish) / FADE) : 0; }

  camera(w: number, h: number): Camera {
    const { right, bottom } = this.inset, W = w - right, H = h - bottom, lab = right + bottom > 0;
    if (this.shot) return { x: this.cam.x, y: this.cam.y, scale: W / this.shot.wide * this.zoom, ax: W * 0.42, ay: H * this.shot.floor };
    return { x: this.cam.x, y: this.cam.y, scale: Math.min(W / (lab ? 4.2 : 5.2), H / 3.9) * this.zoom, ax: W * (w < 640 ? 0.42 : 0.4), ay: lab ? H * 0.8 : h < 520 ? H * 0.72 : Math.min(H * (w < 640 ? 0.64 : 0.71), H - 215) }; // 215: lo que ocupan los botones con un aviso encima
  }
  draw(r: Renderer, time: number): Label[] {
    const cam = this.camera(r.width, r.height), labels: Label[] = [], s = this.lead, floor = WORLDS[this.world];
    const [lx, ly] = s?.center() ?? [0, 0]; r.fade = this.fade;
    r.begin(cam, time, true, s ? { x: lx, height: Math.max(0, floor.ground(lx) - ly - this.rig.restCom * 0.9), color: this.skin.flesh } : undefined);
    if (!s) { r.end(); return labels; }
    const seen = (x: number) => Math.abs(x - this.cam.x) < r.width / cam.scale;
    if (this.options.clones && !this.xray) r.herdOf(this.rig, this.clones.filter(c => seen(c.center()[0])).map((c, i) => ({ x: c.x, y: c.y, alpha: (c.fallen ? 0.045 : 0.1) + 0.05 * (i % 4) / 3 })), cam, r.palette.clone);
    const blink = time % 3.4 < 0.12 ? 0.05 : 1;
    const foe = this.trial || this.kid ? null : this.foe;
    if (this.twin && !foe) {
      const g = this.twin, [gx, gy] = g.center();
      if (seen(gx)) { r.creature(g.rig, g.x, g.y, cam, { blink, sad: 0, mouth: 0.4, lookX: 1, lookY: 0, skin: this.skin, alpha: 0.38 }); if (Math.abs(gx - lx) > this.rig.height * 0.8) labels.push({ x: gx, y: gy - g.rig.height * 0.6 - 0.12, text: T.noPush, color: '#ffffffd0', size: 15 }); }
    } else if ((this.options.first || this.trial || foe) && this.ghost) {
      const g = this.ghost, [gx, gy] = g.center();
      if (seen(gx) || foe) { r.creature(g.rig, g.x, g.y, cam, { blink, sad: foe ? 0 : 0.9, mouth: foe ? 0.5 : 0.1, lookX: 1, lookY: 0, skin: foe ? foe.skin : PAST, alpha: foe ? 0.82 : 0.5 }); labels.push({ x: gx, y: gy - g.rig.height * 0.6 - 0.12, text: this.trial ? this.trial.mute ? T.wholeBrain : T.nowOne : foe ? foe.name : this.rival ? T.oldBody : T.firstTry, color: foe ? '#ffffff' : '#ffb3c2', size: foe ? 18 : 15, pin: !!foe }); }
    }
    r.creature(this.rig, s.x, s.y, cam, { blink, sad: this.sad, mouth: Math.max(0, Math.min(1, this.speed / 3 - 0.15)), lookX: Math.max(-1, Math.min(1, this.speed / 1.5)), lookY: this.sad * 0.8 - 0.1, activity: s.output, skin: this.skin, alpha: this.xray ? 0.38 : 1 });
    for (const b of this.bubbles) r.cap(b.x, b.y, b.x, b.y, b.r, r.palette.rim, Math.min(1, b.life) * 0.55, this.world === 'luna' ? 1 : 0.5);
    r.flush(cam); r.end();
    const world = floor, half = r.width / cam.scale;
    for (let m = Math.ceil(this.cam.x - half); m < this.cam.x + half; m++) labels.push({ x: m, y: world.ground(m), text: m % 5 ? '' : `${m} m`, color: '#ffffffb0', size: 16, tick: m % 5 ? 6 : 12 });
    if (this.record > 1) labels.push({ x: this.record, y: world.ground(this.record), text: T.record, color: '#ffd45e', size: 16, pole: 1.7 });
    return labels;
  }
}
