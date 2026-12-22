import { anatomy, describeGene, type Anatomy } from '../core/anatomy';
import type { Kin } from '../core/evolve';
import { HIDDEN } from '../core/rig';
import type { Sim } from '../core/sim';
import type { Skeleton } from '../core/skeleton';
import { WORLDS } from '../core/worlds';
import type { Trainer } from '../train/trainer';
import { SIDES, TESTS } from '../core/tough';
import type { Answer, Ask } from '../train/probe';
import type { Camera } from '../view/renderer';
import { metres, type Stage } from '../view/stage';
import { milestones, Relay } from './family';

// un color fijo por extremidad; orden y tonos validados para daltonismo sobre este fondo
const LIMBS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'], OTHER = '#8fa5a8';
const INK = '#f2fffb', SOFT = '#b4d6d6', GRID = 'rgba(255,255,255,.12)', FONT = '"Fredoka Variable", sans-serif';
const POS: [number, number, number] = [255, 212, 94], NEG: [number, number, number] = [120, 190, 255], MID: [number, number, number] = [70, 96, 104];
const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const signed = (v: number) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2).replace('.', ',');
const num = (v: number, d = 1) => v.toFixed(d).replace('.', ',');
const ORIGIN = '#f2fffb', KINDS: Record<Kin['kind'], string> = { azar: ORIGIN, guardado: ORIGIN, cambio: '#ffd45e', cruce: '#ff7fae' };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

type Tab = 'cerebro' | 'pasos' | 'evolucion' | 'familia';
const SPAN = 300; // 5 s de memoria a 60 pasos por segundo
interface Spot { x: number; y: number; r: number }

/** El laboratorio: ver el cerebro, los músculos y la evolución por dentro, y apagar piezas a ver qué pasa. */
export class Lab {
  isOpen = false; tab: Tab = 'cerebro';
  private stage: Stage | null = null; private trainer: Trainer | null = null; private skeleton: Skeleton | null = null; private body: Anatomy | null = null;
  private relay: Relay | null = null; private kin: Kin | null = null; private knots: { x: number; y: number; k: Kin }[] = []; private rows = { top: 0, height: 1 };
  private era = -1; private plot = { left: 0, right: 1, top: 0, bottom: 0, n: 1 }; private pinned = -1; private hover = -1; private mouse: { x: number; y: number } | null = null; private spots: Spot[] = []; private order: number[] = []; private place = new Int32Array(0); // orden en pantalla: por extremidad
  private feet: Uint8Array[] = []; private muscles: Float32Array[] = []; private speed: number[] = []; private level: number[] = []; private trail: [number, number][] = []; private push: Float32Array = new Float32Array(0);
  private useIn = new Float32Array(0); private useHid = new Float32Array(HIDDEN); private lastX = 0;
  private probe: Worker | null = null; private asked = 0; private answer: Answer | null = null; private askedFor: Float32Array | null = null;
  private genes: Float32Array | null = null; private flash = new Float32Array(0); private info = ''; private readonly canvas: HTMLCanvasElement; private readonly g: CanvasRenderingContext2D;

  /** Llevar la carrera de los antepasados a pantalla completa. */
  onFamily: (() => void) | null = null;
  constructor(private readonly root: HTMLElement, private readonly onToggle: (open: boolean) => void) {
    this.canvas = root.querySelector('canvas')!; this.g = this.canvas.getContext('2d')!;
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role=tab]')];
    tabs.forEach((t, i) => {
      t.onclick = () => this.show(t.dataset.tab as Tab);
      t.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); } };
    });
    root.querySelector<HTMLElement>('.close')!.onclick = () => this.close();
    root.querySelector<HTMLElement>('#xray')!.onclick = e => { const b = e.currentTarget as HTMLElement, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (this.stage) this.stage.xray = on; };
    const place = (e: PointerEvent) => { const r = this.canvas.getBoundingClientRect(); this.mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; this.hover = this.near(this.mouse, e.pointerType === 'mouse' ? 14 : 24); this.canvas.style.cursor = this.hover >= 0 ? 'pointer' : ''; };
    this.canvas.onpointermove = place; this.canvas.onpointerleave = () => { this.mouse = null; this.hover = -1; };
    this.canvas.onpointerdown = e => { place(e); if (this.tab === 'cerebro') this.pinned = this.hover === this.pinned ? -1 : this.hover; else if (this.tab === 'evolucion') this.pickEra(); else if (this.tab === 'familia') this.pickKin(); if (e.pointerType !== 'mouse') this.hover = -1; };
    this.canvas.onkeydown = e => {
      if (this.tab === 'evolucion' && this.trainer) { const m = this.trainer.champions.length, d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d && m) { e.preventDefault(); this.era = this.era < 0 ? m - 1 : Math.max(0, Math.min(m - 1, this.era + d)); } return; }
      if (this.tab === 'familia' && this.trainer?.best) { const l = this.trainer.best.line, d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, i = this.kin ? l.indexOf(this.kin) : -1; if (d && l.length) { e.preventDefault(); this.kin = l[i < 0 ? l.length - 1 : Math.max(0, Math.min(l.length - 1, i + d))]; } return; }
      if (this.tab !== 'cerebro' || !this.stage) return; const n = this.units, d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); this.pinned = this.order[((this.pinned < 0 ? (d > 0 ? -1 : 0) : this.place[this.pinned]) + d + n) % n]; } else if ((e.key === 'Enter' || e.key === ' ') && this.pinned >= 0) { e.preventDefault(); this.flip(this.pinned); }
    };
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && this.isOpen && !document.querySelector('dialog[open]')) this.close(); });
  }
  private get units() { const r = this.stage!.rig; return r.IN + HIDDEN + r.J; }
  private get focus() { return this.hover >= 0 && this.tab === 'cerebro' ? this.hover : this.pinned; }

  /** Se llama al empezar a entrenar un bicho o cambiar de mundo. */
  attach(stage: Stage, trainer: Trainer, skeleton: Skeleton) {
    this.stage = stage; this.trainer = trainer; this.skeleton = skeleton; this.shown = ''; this.body = anatomy(stage.rig); this.sort(); this.era = this.pinned = this.hover = -1; this.answer = this.askedFor = this.genes = null; this.relay = this.kin = null;
    this.useIn = new Float32Array(stage.rig.IN); this.useHid.fill(0); this.push = new Float32Array(stage.rig.n); this.flash = new Float32Array(stage.rig.genes); this.clear();
    stage.onTick = s => { if (this.isOpen) this.listen(s); }; stage.onRound = () => { this.clear(); this.ask(); }; this.layout();
  }
  private sort() {
    const { IN, J } = this.stage!.rig, js = this.body!.joints, byLimb = Array.from({ length: J }, (_, j) => j).sort((a, b) => js[a].limb - js[b].limb || a - b);
    this.order = [...Array.from({ length: IN - J }, (_, i) => i), ...byLimb.map(j => IN - J + j), ...Array.from({ length: HIDDEN }, (_, h) => IN + h), ...byLimb.map(j => IN + HIDDEN + j)];
    this.place = new Int32Array(this.order.length); this.order.forEach((u, i) => { this.place[u] = i; });
  }
  detach() { this.stage = null; this.trainer = null; }
  open() { if (!this.stage) return; this.isOpen = true; this.root.hidden = false; this.layout(); this.ask(); this.onToggle(true); this.root.querySelector<HTMLElement>('[aria-selected=true]')!.focus(); }
  close() {
    if (!this.isOpen) return; this.isOpen = false; this.root.hidden = true; if (this.stage?.trial) this.stage.experiment(null);
    this.layout(); this.probe?.terminate(); this.probe = null; this.askedFor = null; this.onToggle(false);
  }
  show(tab: Tab) {
    this.tab = tab; this.hover = -1; this.info = ''; this.root.dataset.tab = tab;
    for (const t of this.root.querySelectorAll<HTMLElement>('[role=tab]')) { const on = t.dataset.tab === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; }
    this.canvas.tabIndex = tab === 'pasos' ? -1 : 0;
  }
  /** Le deja sitio al bicho en la parte de pantalla que no tapa el panel. */
  layout() {
    if (!this.stage) return; const box = this.root.getBoundingClientRect(), side = box.height > innerHeight * 0.95; // al lado del bicho o debajo, según decida el CSS
    this.stage.inset = this.isOpen ? { right: side ? box.width : 0, bottom: side ? 0 : box.height } : { right: 0, bottom: 0 };
    this.stage.xray = this.isOpen && this.root.querySelector('#xray')!.getAttribute('aria-pressed') === 'true';
  }
  private calm: (Float32Array | null)[] = []; private hits: number[] = []; private seen = 0; // el gemelo sin empujón, y hace cuántos pasos fue cada golpe
  private clear() { this.calm = []; this.hits = []; this.seen = this.stage?.pushes ?? 0; this.feet = []; this.muscles = []; this.speed = []; this.level = []; this.trail = []; this.push.fill(0); }

  // ───────── escuchar ─────────
  private listen(s: Sim) {
    const { rig } = s, limbs = this.body!.limbs, [x, y] = s.center();
    this.feet.push(Uint8Array.from(limbs, l => s.touch[l.ids[l.ids.length - 1]])); this.muscles.push(Float32Array.from(s.output));
    const st = this.stage!; this.calm.push(st.twin ? Float32Array.from(st.twin.output) : null); if (this.calm.length > SPAN) this.calm.shift(); this.hits = this.hits.map(k => k + 1).filter(k => k < SPAN); if (st.pushes !== this.seen) { this.seen = st.pushes; this.hits.push(0); }
    this.speed.push(this.speed.length ? (x - this.lastX) * 60 : 0); this.lastX = x; this.level.push(s.tilt); this.trail.push([x, y]);
    for (const a of [this.feet, this.muscles, this.speed, this.level]) if (a.length > SPAN) a.shift(); if (this.trail.length > 90) this.trail.shift();
    for (let i = 0; i < rig.n; i++) this.push[i] = Math.max(this.push[i] * 0.86, Math.min(1, s.impact[i] * 60));
    for (let i = 0; i < rig.IN; i++) this.useIn[i] += (Math.abs(s.input[i]) - this.useIn[i]) * 0.02;
    for (let h = 0; h < HIDDEN; h++) this.useHid[h] += (Math.abs(s.hidden[h]) - this.useHid[h]) * 0.02;
  }
  private ask() {
    const s = this.stage, genes = s?.trial?.genes ?? s?.lead?.genes; if (!this.isOpen || !s || !genes || genes === this.askedFor) return;
    if (!this.probe) { this.probe = new Worker(new URL('../train/probe.ts', import.meta.url), { type: 'module' }); this.probe.onmessage = (e: MessageEvent<Answer>) => { if (e.data.id === this.asked) this.answer = e.data; }; }
    this.askedFor = genes; this.probe.postMessage({ id: ++this.asked, skeleton: this.skeleton!, world: s.world, genes, old: s.rival } satisfies Ask);
  }
  /** Cuántos empujones aguanta y por dónde flojea, medido en segundo plano. */
  private grit() {
    if (!this.answer) return ' Midiendo cuánto aguanta…'; const h = this.answer.held; if (!h) return ''; const add = (a: number[]) => a.reduce((p, q) => p + q, 0), was = this.stage!.rival && this.answer.before, sum = add(h), low = Math.min(...h);
    return ` Aguanta ${sum} de ${h.length * TESTS} empujones${was ? ` (antes del retoque, ${add(was)})` : ''}${low === TESTS ? ': no hay quien lo tumbe.' : sum ? `; lo que peor lleva es que lo empujen ${SIDES[h.indexOf(low)][0]}.` : '.'}`;
  }
  private loss(u: number) { return this.answer ? this.answer.whole - this.answer.without[u] : null; }
  private muted(u: number) { return !!this.stage?.trial?.mute?.[u]; }
  /** El campeón que mandaba en la generación que se ha tocado. */
  private pickEra() {
    const m = this.mouse, p = this.plot, all = this.trainer?.champions; if (!m || !all?.length || m.x < p.left - 8 || m.x > p.right + 8 || m.y > p.bottom + 8) return;
    const g = (m.x - p.left) / (p.right - p.left) * p.n + 1; let i = 0; while (i + 1 < all.length && all[i + 1].gen <= g) i++; this.era = i === this.era ? -1 : i;
  }
  private pickKin() {
    const m = this.mouse; if (!m) return; let best: Kin | null = null, d = 26; for (const o of this.knots) { const q = Math.hypot(o.x - m.x, o.y - m.y); if (q < d) { d = q; best = o.k; } }
    if (m.y >= this.rows.top) best = this.relay?.runners[Math.floor((m.y - this.rows.top) / this.rows.height)]?.kin ?? null;
    this.kin = best === this.kin ? null : best;
  }
  private flip(u: number) {
    const s = this.stage!; if (u < 0) return; const mute = s.trial?.mute ? s.trial.mute.slice() : new Uint8Array(this.units); mute[u] ^= 1; s.experiment(mute.some(v => v) ? mute : null);
  }

  // ───────── palabras ─────────
  private name(u: number) { const { IN } = this.stage!.rig, b = this.body!; return u < IN ? b.senses[u] : u < IN + HIDDEN ? `Neurona ${u - IN + 1}` : b.joints[u - IN - HIDDEN].name; }
  private wIn(h: number, i: number) { return this.stage!.lead!.genes[h * (this.stage!.rig.IN + 1) + i]; }
  private wOut(j: number, h: number) { return this.stage!.lead!.genes[HIDDEN * (this.stage!.rig.IN + 1) + j * (HIDDEN + 1) + h]; }
  private top(n: number, f: (i: number) => number) { return Array.from({ length: n }, (_, i) => i).sort((a, b) => f(b) - f(a)).slice(0, 2); }
  private explain(u: number): string {
    const { IN, J } = this.stage!.rig, both = (a: number[], n: (i: number) => string) => a.map(n).join(' y ');
    const heard = (h: number) => this.top(IN, i => Math.abs(this.wIn(h, i)) * this.useIn[i]).map(i => lower(this.body!.senses[i])).join(' y ');
    const what = u < IN ? `Lo usan sobre todo ${both(this.top(HIDDEN, h => Math.abs(this.wIn(h, u))), h => `la neurona ${h + 1}`)}.`
      : u < IN + HIDDEN ? `Escucha sobre todo ${heard(u - IN)}. Mueve ${both(this.top(J, j => Math.abs(this.wOut(j, u - IN))), j => lower(this.body!.joints[j].name))}.`
      : `Le dan órdenes sobre todo ${both(this.top(HIDDEN, h => Math.abs(this.wOut(u - IN - HIDDEN, h)) * this.useHid[h]), h => `la neurona ${h + 1}`)}.`;
    const l = this.loss(u), cost = l === null ? 'Midiendo cuánto hace falta…' : l > 0.3 ? `Sin esto corre ${metres(l)} m menos.` : l < -0.3 ? `Sin esto correría ${metres(-l)} m más.` : 'Si falta, casi no se nota.';
    return `${what} ${cost}`;
  }
  private write() {
    const s = this.stage!, r = s.rig, u = this.focus, off = s.trial?.mute ? s.trial.mute.reduce((a, b) => a + b, 0) : 0; let title = '', text = ''; const actions: [string, () => void][] = [];
    if (this.tab === 'cerebro') {
      const race = s.trialDelta === null ? 'Corre contra el mismo cerebro entero.' : `Ha quedado a ${metres(Math.abs(s.trialDelta))} m ${s.trialDelta < 0 ? 'por detrás' : 'por delante'} del cerebro entero.`;
      if (u >= 0 && this.muted(u)) { title = `${this.name(u)}: ${off > 1 ? `apagado, con ${off - 1} más` : 'apagado'}`; text = race; }
      else if (u >= 0) { title = this.name(u); text = this.explain(u); }
      else if (off) { title = off === 1 ? '1 pieza apagada' : `${off} piezas apagadas`; text = race; }
      else if (s.react && s.react.some(v => v > 0.02)) { const v = s.react, all = Array.from(v, (_, i) => i).sort((a, b) => v[b] - v[a]).slice(0, 3).map(i => this.name(i)); title = 'Reaccionando al empujón'; text = `Lo que más ha cambiado frente a su gemelo sin empujar: ${lower(all[0])}, ${lower(all[1])} y ${lower(all[2])}.`; }
      else { title = `${(r.IN * HIDDEN + HIDDEN * r.J).toLocaleString('es-ES')} conexiones`; text = 'Toca una pieza para saber qué hace, y apágala a ver qué pasa. El anillo mide los metros que se pierden sin ella.'; }
      if (this.pinned >= 0) { const p = this.pinned; actions.push([this.muted(p) ? 'Encender' : 'Apagar', () => this.flip(p)]); }
      if (off) actions.push(['Encender todo', () => s.experiment(null)]);
    } else if (this.tab === 'pasos') {
      const n = Math.max(1, this.speed.length), mean = (a: number[]) => a.reduce((p, q) => p + q, 0) / n, legs = this.body!.limbs.map((l, i) => l.leg ? i : -1).filter(i => i >= 0);
      let steps = 0, air = 0; this.feet.forEach((f, k) => { if (!f.some(v => v)) air++; for (const i of legs) if (k && f[i] && !this.feet[k - 1][i]) steps++; });
      title = `${num(Math.max(0, mean(this.speed)))} m/s`; text = `${num(steps / n * 60)} pasos por segundo · ${Math.round(air / n * 100)} % del tiempo sin apoyar ninguna punta · ${Math.round(mean(this.level.map(Math.abs)) * 57.3)}° de inclinación media.${this.grit()}`;
    } else if (this.tab === 'familia') {
      const l = this.trainer!.best?.line ?? [], k = this.kin, i = k ? l.indexOf(k) : -1, past = s.trial?.era ? s.trial : null;
      if (k && i >= 0) {
        const up = l[i - 1], gain = up ? k.distance - up.distance : 0, how = gain > 0.05 ? `Corre ${metres(gain)} m más que su antepasado.` : gain < -0.05 ? `Corre ${metres(-gain)} m menos: no todos los pasos son hacia delante.` : 'Corre casi lo mismo.';
        title = `Generación ${s.base + k.gen}: ${metres(k.distance)} m`;
        text = k.kind === 'azar' ? 'Nació con un cerebro al azar. De aquí viene toda la familia.' : k.kind === 'guardado' ? 'Llegó sabiendo lo que aprendió otro día.' : k.gap ? `${how.replace('su antepasado', 'el anterior del mapa')} Entre los dos hubo ${k.gap} más.` : k.kind === 'cruce' ? `Mezcla de dos: uno hacía ${metres(up?.distance ?? 0)} m y el otro ${metres(k.mate ?? 0)}. ${how}` : `Nació con ${plural(k.changed, 'gen cambiado', 'genes cambiados')}. ${how}`;
        if (past?.genes !== k.genes) actions.push(['Verlo correr', () => s.rewind(k.genes, s.base + k.gen)]);
      } else {
        const n = (q: Kin['kind']) => l.filter(a => a.kind === q).length, hops = l.filter((a, j) => j && a.group !== l[j - 1].group).length;
        const lost = l.reduce((a, b) => a + (b.gap ?? 0), 0); title = plural(l.length + lost, 'generación de familia', 'generaciones de familia').replace(/^1 .*/, 'El primero de su familia'); const parts = [[n('cambio'), 'mutación', 'mutaciones'], [n('cruce'), 'cruce', 'cruces'], [hops, 'mudanza de grupo', 'mudanzas de grupo']].filter(q => q[0]).map(q => plural(...q as [number, string, string]));
        if (l.length > 1 && this.onFamily) actions.push(['Carrera de todos', this.onFamily]);
        text = lost ? `Aquí están los ${l.length} que más cambiaron la marca. Toca a uno para conocerlo.` : `${parts.length ? `${parts.join(', ').replace(/, ([^,]*)$/, ' y $1')} hasta el de ahora. ` : ''}Toca a un antepasado para conocerlo.`;
      }
      if (past) actions.push(['Volver al de ahora', () => s.experiment(null)]);
    } else {
      const t = this.trainer!, first = s.first, best = t.best?.genes; let same = 0; if (first && best) for (let k = 0; k < best.length; k++) if (best[k] === first[k]) same++;
      const past = s.trial?.era ? s.trial : null, c = t.champions[this.era];
      if (past) {
        title = `Generación ${past.era} contra la de ahora`; text = s.trialDelta === null ? 'El fantasma es el mejor de ahora.' : `La de entonces se queda a ${metres(Math.abs(s.trialDelta))} m ${s.trialDelta < 0 ? 'por detrás' : 'por delante'}.`;
        actions.push(['Volver al de ahora', () => s.experiment(null)]);
      }
      if (c && past?.era !== s.base + c.gen) { if (!past) { title = `El mejor de la generación ${s.base + c.gen}`; text = `Hacía ${metres(c.distance)} m en 10 segundos.`; } actions.unshift(['Verlo correr', () => s.rewind(c.genes, s.base + c.gen)]); }
      const key = title + text + actions.map(a => a[0]); if (c || past) { this.put(title, text, actions, key); return; }
      title = `${r.genes} genes`; text = `El mejor conserva ${best ? Math.round(same / best.length * 100) : 100} % de los del primer intento. Cada cuadro es uno. Toca la curva para volver a ver a un campeón antiguo.`;
    }
    this.put(title, text, actions, title + text + actions.map(a => a[0]));
  }
  private put(title: string, text: string, actions: [string, () => void][], key: string) {
    if (key === this.info) return; this.info = key;
    const box = this.root.querySelector('.info')!, p = box.querySelector('p')!, b = document.createElement('b'); b.textContent = title; p.replaceChildren(b, ` ${text}`);
    const row = box.querySelector('div')!; row.replaceChildren(...actions.map(([label, run]) => { const x = document.createElement('button'); x.textContent = label; x.onclick = run; return x; }));
  }

  // ───────── dibujar ─────────
  private near(p: { x: number; y: number }, reach: number) { let best = -1, d = reach; if (this.tab === 'cerebro') this.spots.forEach((s, i) => { const q = Math.hypot(s.x - p.x, s.y - p.y); if (q < d) { d = q; best = i; } }); return best; }
  private color(limb: number) { return LIMBS[limb] ?? OTHER; }
  private skip = false; private shown = '';
  draw(time: number, dt: number) {
    if (!this.isOpen || !this.stage?.lead || !this.trainer) return;
    const c = this.canvas, d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d); if (!w || !h) return;
    // el cerebro piensa 30 veces por segundo: dibujarlo más a menudo solo gasta batería
    const view = `${this.tab} ${this.focus} ${W} ${H}`; this.skip = !this.skip && this.tab === 'cerebro' && view === this.shown; if (this.skip) { this.prepare(time); return; } this.shown = view;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    this.g.setTransform(d, 0, 0, d, 0, 0); this.g.clearRect(0, 0, w, h); this.g.textBaseline = 'middle';
    if (this.tab === 'cerebro') this.drawBrain(w, h, time); else if (this.tab === 'pasos') this.drawSteps(w, h); else if (this.tab === 'familia') this.drawFamily(w, h, dt); else this.drawEvolution(w, h, dt);
    this.write();
  }
  private text(t: string, x: number, y: number, size = 13, color = SOFT, align: CanvasTextAlign = 'left', weight = 500) { const g = this.g; g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); }

  /** Las conexiones que entran se pintan aparte, en el fotograma que queda libre entre dos dibujos: así ninguno se lleva todo el trabajo. */
  private readonly layer = document.createElement('canvas'); private ready = '';
  private prepare(time: number) {
    const c = this.canvas, l = this.layer, g = l.getContext('2d')!, d = Math.min(2, devicePixelRatio || 1); if (l.width !== c.width || l.height !== c.height) { l.width = c.width; l.height = c.height; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, l.width, l.height); this.wires(g, true, time); this.ready = this.shown;
  }
  private wires(g: CanvasRenderingContext2D, incoming: boolean, time: number) {
    const s = this.stage!.lead!, { IN, J } = s.rig, P = this.spots, f = this.focus, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    g.lineCap = 'butt'; // las puntas quedan debajo de las neuronas
    // agrupadas por color e intensidad: unas pocas pasadas en vez de cientos
    const lines = new Map<number, Path2D>(), dots = [new Path2D(), new Path2D()], LV = 8;
    const wire = (a: number, b: number, w: number, x: number, seed: number) => {
      const v = w * (f === a || f === b ? Math.sign(x || 1) * Math.max(1.1, Math.abs(x)) : x); // al elegir una pieza, sus conexiones se ven aunque esté callada

      const mine = f < 0 || f === a || f === b, m = Math.min(1, Math.abs(v) * 0.55); if (!mine ? m < 0.12 : m < 0.08) return;
      const p = P[a], q = P[b], mx = (p.x + q.x) / 2, side = v > 0 ? 0 : 1, key = side * 100 + (mine ? 1 + Math.round(m * LV) : 0);
      let path = lines.get(key); if (!path) lines.set(key, path = new Path2D()); path.moveTo(p.x, p.y); path.bezierCurveTo(mx, p.y, mx, q.y, q.x, q.y);
      if (mine && m > 0.22 && !still) { // el impulso viaja por la conexión
        const t = (time * 1.1 + seed * 0.618) % 1, k = 1 - t, x = k * k * k * p.x + 3 * k * k * t * mx + 3 * k * t * t * mx + t * t * t * q.x, y = k * k * k * p.y + 3 * k * k * t * p.y + 3 * k * t * t * q.y + t * t * t * q.y;
        const R = 1 + m * 2.2; dots[side].moveTo(x + R, y); dots[side].arc(x, y, R, 0, 7);
      }
    };
    if (incoming) for (let a = 0; a < HIDDEN; a++) for (let i = 0; i < IN; i++) wire(i, IN + a, this.wIn(a, i), s.input[i], a * 31 + i);
    else for (let j = 0; j < J; j++) for (let a = 0; a < HIDDEN; a++) wire(IN + a, IN + HIDDEN + j, this.wOut(j, a), s.hidden[a], j * 17 + a * 7);
    for (const [key, path] of [...lines].sort((a, b) => a[0] % 100 - b[0] % 100)) { const k = key % 100, m = (k - 1) / LV; g.strokeStyle = rgba(key < 100 ? POS : NEG, k ? 0.07 + m * (f < 0 ? 0.55 : 0.85) : 0.05); g.lineWidth = k ? 0.6 + m * 2.6 : 0.8; g.stroke(path); }
    dots.forEach((p, i) => { g.fillStyle = rgba(i ? NEG : POS, 0.95); g.fill(p); });
  }
  private drawBrain(w: number, h: number, time: number) {
    const g = this.g, s = this.stage!.lead!, { IN, J } = s.rig, n = IN + HIDDEN + J, small = w < 520, top = 26, H = h - top - 6, xs = small ? H / IN < 12.5 ? [w * 0.24, w * 0.45, w * 0.64] : [w * 0.3, w * 0.52, w * 0.7] : [w * 0.27, w * 0.52, w * 0.74];
    const at = (u: number): Spot => {
      const o = this.place[u], [l, i, m] = o < IN ? [0, o, IN] : o < IN + HIDDEN ? [1, o - IN, HIDDEN] : [2, o - IN - HIDDEN, J], row = H / m;
      return { x: xs[l], y: top + (i + 0.5) * row, r: l === 1 ? Math.min(11, row * 0.3) : Math.max(2.5, Math.min(7, row / 2 - 5)) };
    };
    const P = this.spots = Array.from({ length: n }, (_, u) => at(u)), f = this.focus;
    this.text('Siente', xs[0], 10, 14, INK, 'center', 600); this.text('Piensa', xs[1], 10, 14, INK, 'center', 600); this.text('Mueve', xs[2], 10, 14, INK, 'center', 600);
    if (this.ready !== this.shown) this.prepare(time);
    g.drawImage(this.layer, 0, 0, this.layer.width / Math.min(2, devicePixelRatio || 1), this.layer.height / Math.min(2, devicePixelRatio || 1)); this.wires(g, false, time); g.lineCap = 'round';
    const all = this.answer ? Math.max(1, Math.abs(this.answer.whole)) : 1;
    for (let u = 0; u < n; u++) {
      const p = P[u], v = u < IN ? s.input[u] : u < IN + HIDDEN ? s.hidden[u - IN] : s.output[u - IN - HIDDEN], m = Math.min(1, Math.abs(v)), c = v > 0 ? POS : NEG, off = this.muted(u), l = this.loss(u);
      g.fillStyle = '#061c26'; g.beginPath(); g.arc(p.x, p.y, p.r + 2, 0, 7); g.fill();
      g.fillStyle = off ? '#33454b' : rgba(MID.map((k, i) => k + (c[i] - k) * m), 1); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
      if (l !== null && l > 0.3 && !off) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, l / all)); g.stroke(); }
      if (off) { g.strokeStyle = '#ff7f98'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.x - 5, p.y - 5); g.lineTo(p.x + 5, p.y + 5); g.moveTo(p.x + 5, p.y - 5); g.lineTo(p.x - 5, p.y + 5); g.stroke(); }
      if (u === f) { g.strokeStyle = '#ffd45e'; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, p.r + 8, 0, 7); g.stroke(); }
    }
    // nombres: todos si caben; si no, por grupos y el de la pieza elegida
    const label = (u: number, right: boolean) => {
      const p = P[u], limb = u < 10 ? -1 : this.body!.joints[u < IN ? u - 10 : u - IN - HIDDEN].limb, x = p.x + (right ? 1 : -1) * (p.r + 12), t = this.name(u).replace(/^Ángulo (.)/, (_, c: string) => c.toUpperCase()), size = small ? 11 : 13;
      if (limb >= 0) { g.fillStyle = this.color(limb); g.beginPath(); g.arc(x + (right ? 3 : -3), p.y, 4, 0, 7); g.fill(); }
      this.text(t, x + (right ? 1 : -1) * (limb >= 0 ? 12 : 0), p.y, size, u === f ? INK : SOFT, right ? 'left' : 'right', u === f ? 600 : 500);
    };
    if (H / IN >= 12.5) for (let u = 0; u < IN; u++) label(u, false);
    else {
      for (const [a, b, t] of [[0, 3, 'Ritmo'], [4, 5, 'Equilibrio'], [6, 7, 'Apoyos'], [8, 9, 'Cuesta'], [10, IN - 1, 'Ángulos']] as const) { const x = xs[0] - 14; g.strokeStyle = GRID; g.lineWidth = 2; g.beginPath(); g.moveTo(x, P[a].y - 3); g.lineTo(x, P[b].y + 3); g.stroke(); this.text(t, x - 6, (P[a].y + P[b].y) / 2, 12, SOFT, 'right'); }
    }
    if (H / J >= 12.5) for (let j = 0; j < J; j++) label(IN + HIDDEN + j, true);
  }

  private drawSteps(w: number, h: number) {
    const g = this.g, rows = this.body!.limbs.map((l, i) => ({ l, i, js: this.body!.joints.map((j, k) => j.limb === i ? k : -1).filter(k => k >= 0) })).filter(r => r.js.length), left = 78, right = w - 10, top = 26, bottom = h - 24, H = Math.min(96, (bottom - top) / rows.length), band = H < 56 ? 4 : 7, X = (k: number) => right - (this.muscles.length - 1 - k) / SPAN * (right - left);
    this.text(this.stage!.twin ? 'Blanco: lo que haría la cadera sin el empujón.' : 'Líneas: fuerza de cada músculo. Banda: la punta toca el suelo.', w < 520 ? 0 : left, 10, w < 520 ? 11 : 13);
    const end = top + H * rows.length; for (let s = 0; s <= 5; s++) { const x = right - s / 5 * (right - left); g.fillStyle = GRID; g.fillRect(x, top, 1, end - top); this.text(s ? `−${s} s` : 'ahora', x, end + 12, 12, SOFT, s ? 'center' : 'right'); }
    rows.forEach(({ l, i, js }, r) => {
      const y = top + r * H, mid = y + (H - band * 2) / 2, amp = (H - band * 2 - (H < 56 ? 3 : 10)) / 2, // con poco sitio, la banda del suelo adelgaza y las líneas aprovechan casi toda la fila
         c = this.color(i); g.fillStyle = c; g.beginPath(); g.arc(6, mid, 5, 0, 7); g.fill(); this.text(l.name, 18, mid, 14, INK, 'left', 600);
      g.fillStyle = GRID; g.fillRect(left, mid, right - left, 1);
      if (this.stage!.twin) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; g.setLineDash([3, 4]); g.beginPath(); let on = false; this.calm.forEach((m, t) => { if (m) { if (on) g.lineTo(X(t), mid - m[js[0]] * amp); else g.moveTo(X(t), mid - m[js[0]] * amp); on = true; } }); g.stroke(); g.setLineDash([]); }
      js.forEach((j, k) => { g.strokeStyle = c; g.globalAlpha = k ? 0.6 : 1; g.lineWidth = k ? 1.5 : 2.5; if (k > 1) g.setLineDash([4, 4]); g.beginPath(); this.muscles.forEach((m, t) => g.lineTo(X(t), mid - m[j] * amp)); g.stroke(); g.setLineDash([]); }); g.globalAlpha = 1;
      g.fillStyle = c; let from = -1; for (let t = 0; t <= this.feet.length; t++) { const on = t < this.feet.length && this.feet[t][i]; if (on && from < 0) from = t; if (!on && from >= 0) { g.beginPath(); g.roundRect(X(from), y + H - band * 1.7, Math.max(3, X(t - 1) - X(from)), band, band / 2); g.fill(); from = -1; } }
    });
    for (const k of this.hits) { const x = X(this.muscles.length - 1 - k); g.fillStyle = '#ffd45e'; g.fillRect(x - 1, top, 2, end - top); this.text('empujón', Math.max(left + 28, Math.min(right - 28, x)), top - 6, 12, '#ffd45e', 'center', 600); }
    const m = this.mouse; if (m && m.x > left && m.x < right && m.y > top && m.y < end) {
      const k = this.muscles.length - 1 - Math.round((right - m.x) / (right - left) * SPAN), row = rows[Math.floor((m.y - top) / H)]; g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(m.x, top, 1, end - top);
      if (k >= 0 && row) this.tip([`${row.l.name}, hace ${num((this.muscles.length - 1 - k) / 60)} s`, ...row.js.map(j => `${this.body!.joints[j].name.split(' · ')[0]}: ${signed(this.muscles[k][j])}`), this.feet[k][row.i] ? 'Tocando el suelo' : 'En el aire'], m.x, m.y, w, h);
    }
  }

  /** La nube de intentos son miles de puntos: se pinta aparte, unas pocas veces por segundo, y la escala solo cambia con ella. */
  private readonly mist = document.createElement('canvas'); private span = { N: 10, max: 2, until: 0, key: '' };
  private drawEvolution(w: number, h: number, dt: number) {
    const g = this.g, t = this.trainer!, cloud = t.cloud, hist = t.history, left = 40, right = w - 12, top = 26, cols = Math.max(24, Math.floor((w - 4) / 13)), genes = t.best?.genes, rowsN = Math.ceil(this.stage!.rig.genes / cols), cell = Math.min(14, (w - 4) / cols), dna = Math.min(h * 0.42, rowsN * cell), ch = dna / rowsN, bottom = h - dna - 46;
    this.text('Cada punto, un intento. La línea, el que va ganando.', w < 520 ? 0 : left, 10, w < 520 ? 11 : 13);
    const key = `${w} ${h} ${this.stage!.world}`, now = performance.now(), stale = now > this.span.until || key !== this.span.key; if (stale) this.span = { N: Math.max(10, hist.length), max: Math.max(2, ...hist, ...cloud.slice(-1).flat()) * 1.08, until: now + 300, key };
    const { N, max } = this.span, min = -max * 0.18, X = (k: number) => left + (k + 0.5) / N * (right - left), Y = (v: number) => bottom - (Math.max(min, v) - min) / (max - min) * (bottom - top);
    const step = max > 24 ? 10 : max > 9 ? 5 : max > 4 ? 2 : 1; for (let v = 0; v < max; v += step) { g.fillStyle = GRID; g.fillRect(left, Y(v), right - left, 1); this.text(`${v} m`, left - 6, Y(v), 12, SOFT, 'right'); }
    if (stale) {
      const c = this.mist, q = c.getContext('2d')!, d = Math.min(2, devicePixelRatio || 1); c.width = this.canvas.width; c.height = this.canvas.height; q.setTransform(d, 0, 0, d, 0, 0);
      q.fillStyle = 'rgba(120,190,255,.42)'; const jump = Math.max(1, Math.ceil(cloud.length / 180)), r = N > 120 ? 1.2 : 1.8, wide = (right - left) / N;
      for (let k = 0; k < cloud.length; k += jump) cloud[k]?.forEach((v, i) => { if (v >= min) q.fillRect(X(k) + ((i * 0.618) % 1 - 0.5) * wide * 0.8 * jump - r, Y(v) - r, r * 2, r * 2); });
    }
    g.drawImage(this.mist, 0, 0, w, h);
    g.strokeStyle = '#ffd45e'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); hist.forEach((v, k) => { if (k < N) g.lineTo(X(k), Y(v)); }); g.stroke();
    this.plot = { left, right, top, bottom, n: N }; const running = this.stage!.trial?.era ?? 0;
    t.champions.forEach((c, i) => { const on = i === this.era, live = running === this.stage!.base + c.gen, x = X(Math.min(N, c.gen) - 1), y = Y(c.distance); g.fillStyle = '#061c26'; g.beginPath(); g.arc(x, y, on || live ? 9 : 5, 0, 7); g.fill(); g.fillStyle = live ? INK : '#ffd45e'; g.beginPath(); g.arc(x, y, on || live ? 6.5 : 3.5, 0, 7); g.fill(); });
    this.text(`generación ${this.stage!.base + 1}`, left, bottom + 13, 12); this.text(`${this.stage!.base + hist.length}`, right, bottom + 13, 12, SOFT, 'right');
    // ADN: azul frena, amarillo empuja; destella lo que acaba de cambiar
    if (!genes) return; if (this.genes !== genes) { if (this.genes) for (let k = 0; k < genes.length; k++) if (genes[k] !== this.genes[k]) this.flash[k] = 1; this.genes = genes; }
    const y0 = h - dna - 2, m = this.mouse; genes.forEach((v, k) => {
      const c = v > 0 ? POS : NEG, a = Math.min(1, Math.abs(v) / 2.2), f = this.flash[k] = Math.max(0, this.flash[k] - dt * 1.2), mix = MID.map((q, i) => { const z = q * 0.6 + (c[i] - q * 0.6) * a; return z + (255 - z) * f; });
      g.fillStyle = rgba(mix.map(Math.round), 1); g.fillRect(2 + (k % cols) * cell, y0 + Math.floor(k / cols) * ch, cell - 1.5, ch - 1.5);
    });
    if (!m) return;
    const k = Math.floor((m.y - y0) / ch) * cols + Math.floor((m.x - 2) / cell);
    if (m.y >= y0 && m.x < 2 + cols * cell && k >= 0 && k < genes.length) { g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(1 + (k % cols) * cell, y0 - 1 + Math.floor(k / cols) * ch, cell + 0.5, ch + 0.5); this.tip([describeGene(k, this.stage!.rig, this.body!, HIDDEN), `Peso: ${signed(genes[k])}`], m.x, m.y, w, h); }
    else if (m.x > left && m.x < right && m.y > top && m.y < bottom) {
      const q = Math.min(hist.length - 1, Math.max(0, Math.floor((m.x - left) / (right - left) * N))), all = (cloud[q] ?? []).slice().sort((a, b) => a - b); if (hist.length) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(X(q), top, 1, bottom - top); this.tip([`Generación ${this.stage!.base + q + 1}`, `Va ganando: ${metres(hist[q])} m`, ...(all.length ? [`Intento típico: ${num(all[all.length >> 1])} m`] : [])], m.x, m.y, w, h); }
    }
  }
  private drawFamily(w: number, h: number, dt: number) {
    const g = this.g, s = this.stage!, t = this.trainer!, line = t.best?.line ?? [], small = w < 520, left = small ? 54 : 74, right = w - 12, top = 28; if (!line.length) return;
    let lx = 0; for (const [c, name] of [[ORIGIN, 'Origen'], [KINDS.cambio, 'Mutación'], [KINDS.cruce, 'Cruce de dos']]) { g.fillStyle = c; g.beginPath(); g.arc(lx + 5, 10, 4.5, 0, 7); g.fill(); this.text(name, lx + 15, 10, small ? 12 : 13); lx += g.measureText(name).width + 34; }
    // el mapa: un carril por grupo, y la línea que lleva hasta el de ahora saltando de uno a otro
    const groups = Math.max(1, t.groups, ...line.map(k => k.group + 1)), lane = Math.min(26, h * 0.4 / groups), step = Math.min(46, (right - left - 44) / Math.max(1, line.length - 1)), Y = (i: number) => top + (i + 0.5) * lane, end = top + groups * lane;
    for (let i = 0; i < groups; i++) { g.fillStyle = GRID; g.fillRect(left, Y(i), right - left, 1); if (lane >= 13 || i % 2 === 0) this.text(small ? `Gr. ${i + 1}` : `Grupo ${i + 1}`, left - 8, Y(i), 12, SOFT, 'right'); }
    // a la misma distancia unos de otros: casi todos nacen al principio y por fechas saldrían amontonados
    this.knots = line.map((k, i) => ({ x: left + 12 + i * step, y: Y(k.group), k }));
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,212,94,.6)'; g.lineWidth = 2.5; g.beginPath();
    this.knots.forEach((p, i) => { const q = this.knots[i - 1]; if (!q) g.moveTo(p.x, p.y); else { const m = (p.x + q.x) / 2; g.bezierCurveTo(m, q.y, m, p.y, p.x, p.y); } }); const tip = this.knots[this.knots.length - 1]; g.stroke();
    g.setLineDash([2, 5]); g.beginPath(); g.moveTo(tip.x, tip.y); g.lineTo(right, tip.y); g.stroke(); g.setLineDash([]);
    this.knots.forEach((p, i) => {
      const gain = i ? Math.max(0, p.k.distance - line[i - 1].distance) : 1, r = Math.max(1.6, Math.min(lane * 0.42, step * 0.46, 2.6 + Math.sqrt(gain) * 2.6)), c = KINDS[p.k.kind];
      if (p.k.kind === 'cruce') { g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x - r - 7, p.y - lane * 0.46); g.quadraticCurveTo(p.x - 1, p.y - lane * 0.46, p.x, p.y); g.stroke(); }
      g.fillStyle = '#061c26'; g.beginPath(); g.arc(p.x, p.y, r + 1.5, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
      if (p.k === this.kin) { g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, r + 5, 0, 7); g.stroke(); }
    });
    let free = -1e9; this.knots.forEach((p, i) => { if (p.x - free < (i ? 34 : 0) || (i && i < line.length - 1 && tip.x - p.x < 34)) return; free = p.x + (i ? 0 : 30); this.text(i ? `${s.base + p.k.gen}` : `gen. ${s.base + p.k.gen}`, p.x, end + 10, 12, SOFT, 'center'); });
    // la carrera: los mismos diez segundos, vistos en antepasados cada vez mejores
    const y0 = end + 24, count = Math.max(2, Math.min(5, Math.floor((h - y0) / 44))), run = this.relay ??= new Relay(s.rig, WORLDS[s.world]);
    if (!run.runners.length || run.update(dt)) run.start(milestones(line, count).map(i => line[i]));
    const rig = s.rig, H = Math.min(92, (h - y0) / run.runners.length), far = Math.max(3, ...run.runners.map(r => r.kin.distance)), a = left + 26, S = (right - 58 - a) / far; this.rows = { top: y0, height: H };
    let wide = 0; for (let i = 0; i < rig.n; i++) wide = Math.max(wide, Math.abs(rig.x[i])); const K = Math.min(H * 0.66 / rig.height, 84 / Math.max(0.3, wide * 2)), world = WORLDS[s.world];
    run.runners.forEach(({ kin, sim }, i) => {
      const base = y0 + (i + 1) * H - 8, [cx] = sim.center(), px = a + Math.max(-0.4, cx) * S, on = kin === this.kin;
      if (on) { g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.roundRect(0, base + 6 - H, w, H - 2, 8); g.fill(); }
      g.fillStyle = 'rgba(120,230,220,.4)'; g.fillRect(left, base, right - left, 1.5); g.fillStyle = 'rgba(255,212,94,.3)'; if (cx > 0) g.fillRect(a, base, px - a, 3);
      this.text('gen.', left - 8, base - 22, 11, SOFT, 'right'); this.text(`${s.base + kin.gen}`, left - 8, base - 8, 14, INK, 'right', 600); this.text(`${metres(cx)} m`, right, base - 12, small ? 13 : 15, sim.fallen ? '#ff9fb2' : INK, 'right', 600);
      // el terreno se estira en llano: cada punto, a su altura sobre el suelo que tiene debajo
      const at = (n: number) => [px + (sim.x[n] - cx) * K, base - (world.ground(sim.x[n]) - sim.y[n]) * K] as const, trace = (ids: ArrayLike<number>) => { g.beginPath(); for (let q = 0; q < ids.length; q++) g.lineTo(...at(ids[q])); };
      for (const c of rig.sk.chains) if (c.closed) { trace(c.ids); g.closePath(); g.fillStyle = 'rgba(120,230,220,.22)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
      this.body!.limbs.forEach((l, q) => { trace(l.ids); g.strokeStyle = this.color(q); g.lineWidth = 2.5; g.stroke(); });
    });
  }
  private tip(lines: string[], x: number, y: number, w: number, h: number) {
    const g = this.g; g.font = `600 13px ${FONT}`; const W = Math.max(...lines.map(l => g.measureText(l).width)) + 22, H = lines.length * 18 + 14, X = x + 14 + W > w ? Math.max(2, x - W - 14) : x + 14, Y = Math.max(2, Math.min(h - H - 2, y - H / 2));
    g.fillStyle = '#0d3a47'; g.beginPath(); g.roundRect(X, Y, W, H, 10); g.fill(); lines.forEach((l, i) => this.text(l, X + 11, Y + 17 + i * 18, 13, i ? SOFT : INK, 'left', i ? 500 : 600));
  }

  /** Rayos X sobre el bicho: huesos, músculos, apoyos y centro de masas. */
  overlay(g: CanvasRenderingContext2D, cam: Camera) {
    const st = this.stage, s = st?.lead; if (!this.isOpen || !st?.xray || !s) return; const { rig } = s, b = this.body!, X = (x: number) => (x - cam.x) * cam.scale + cam.ax, Y = (y: number) => (y - cam.y) * cam.scale + cam.ay;
    const z = Math.max(0.5, Math.min(1, cam.scale / 145)); // en pantallas pequeñas, trazos más finos para no tapar al bicho
    g.save(); g.beginPath(); g.rect(0, 0, innerWidth - st.inset.right, innerHeight - st.inset.bottom); g.clip(); g.lineCap = g.lineJoin = 'round'; g.setLineDash([]);
    for (const c of rig.sk.chains) if (c.closed) { g.strokeStyle = 'rgba(242,255,251,.75)'; g.lineWidth = 2; g.beginPath(); c.ids.forEach(i => g.lineTo(X(s.x[i]), Y(s.y[i]))); g.closePath(); g.stroke(); }
    b.limbs.forEach((l, i) => { g.strokeStyle = this.color(i); g.lineWidth = 4 * z; g.beginPath(); l.ids.forEach(k => g.lineTo(X(s.x[k]), Y(s.y[k]))); g.stroke(); });
    g.strokeStyle = 'rgba(242,255,251,.55)'; g.lineWidth = 2; g.setLineDash([2, 6]); g.beginPath(); for (const [x, y] of this.trail) g.lineTo(X(x), Y(y)); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < rig.n; i++) if (this.push[i] > 0.06) { const x = X(s.x[i]), y = Y(s.y[i]) + 3, k = (12 + this.push[i] * 46) * z; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 3 * z; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - k); g.stroke(); g.beginPath(); g.moveTo(x, y - k - 7 * z); g.lineTo(x - 6 * z, y - k + 2 * z); g.lineTo(x + 6 * z, y - k + 2 * z); g.fill(); }
    const focus = this.tab === 'cerebro' ? this.focus : -1, u = focus - rig.IN - HIDDEN, sense = focus - 10;
    for (let j = 0; j < rig.J; j++) {
      const m = rig.jm[j], x = X(s.x[m]), y = Y(s.y[m]), v = s.output[j], from = Math.atan2(s.y[rig.jb[j]] - s.y[m], s.x[rig.jb[j]] - s.x[m]); g.fillStyle = '#061c26'; g.beginPath(); g.arc(x, y, 6 * z, 0, 7); g.fill();
      g.strokeStyle = rgba(v > 0 ? POS : NEG, 1); g.lineWidth = 4 * z; g.beginPath(); g.arc(x, y, 11 * z, from, from + v * 2.4, v < 0); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, y, 3 * z, 0, 7); g.fill();
      if (j === u || (sense >= 0 && sense === j && focus < rig.IN)) { g.strokeStyle = '#ffd45e'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 21 * z, 0, 7); g.stroke(); g.font = `600 15px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#04141be0'; g.strokeText(b.joints[j].name, x, y - 30); g.fillStyle = INK; g.fillText(b.joints[j].name, x, y - 30); }
    }
    const [cx, cy] = s.center(), x = X(cx), y = Y(cy); g.fillStyle = INK; g.beginPath(); g.arc(x, y, 9 * z, 0, 7); g.fill(); g.fillStyle = '#061c26'; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, 7 * z, a, a + Math.PI / 2); g.fill(); }
    g.restore();
  }
}
