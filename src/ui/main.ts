import '@fontsource-variable/fredoka';
import './style.css';
import { EXAMPLES } from '../core/examples';
import { decode, encode, race } from '../core/link';
import { rig, type Rig } from '../core/rig';
import { sketch, type Edit, type Pt, type Sketch } from '../core/skeleton';
import { WORLDS, type WorldId } from '../core/worlds';
import { Trainer } from '../train/trainer';
import { between, PAST, SKINS, type SkinId } from '../view/palettes';
import { Renderer } from '../view/renderer';
import { metres, versus, Stage, type Foe } from '../view/stage';
import { kinship, merge, mark, restore, revert, store, tweak, type Creature, type Kinship } from './creatures';
import { drawLabels } from '../view/labels';
import { Derby, type Entrant } from '../view/derby';
import { Clip, support } from './clip';
import { Lab } from './lab';
import { fillList } from './list';
import { drawBrain, drawGraph } from './panels';
import { Sound } from './sound';
import { milestones, thin } from './family';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => $<HTMLButtonElement>(id);
const canvas = $<HTMLCanvasElement>('gl'), over = $<HTMLCanvasElement>('over'), pen = over.getContext('2d')!;
let renderer: Renderer;
try { renderer = new Renderer(canvas); } catch (e) { $('broken').hidden = false; throw e; }

// ───────── dibujo ─────────
let strokes: Pt[][] = [], edits: Edit[] = [], current: Pt[] | null = null, grabbed = -1, tweaking = false;
let made: Sketch | null = null, body: Rig | null = null;
type Duel = NonNullable<ReturnType<typeof decode>>;
let duel: Duel | null = null; // el reto que se está jugando
let open: Creature | null = null, all: Creature[] = [], touched = false; // el bicho abierto, todos los guardados y si se ha tocado el dibujo desde que se abrió
const relation = (): Kinship => !open || !made ? 'new' : touched ? kinship(open.skeleton, made.skeleton) : 'same';
const training = () => document.body.dataset.screen !== 'draw';

function rebuild() {
  made = sketch(strokes, edits); body = made && rig(made.skeleton);
  const any = strokes.length > 0;
  if (!body && tweaking) setTweak(false);
  button('undo').disabled = button('clear').disabled = !any; button('tweak').disabled = button('alive').disabled = !body;
  $('examples').hidden = any; $('tools').hidden = $('skins').hidden = !any;
  const kin = relation(), known = !!open && !!body && kin !== 'new';
  $('title').textContent = known ? open!.name : duel ? `Dibuja un rival para ${duel.name}` : 'Dibuja un bicho';
  button('clear').textContent = open ? 'Dibujar otro' : 'Borrar'; button('alive').textContent = known ? '¡A correr!' : '¡Que viva!';
  document.querySelector<HTMLElement>('#examples .mine')!.hidden = !all.length;
  $('hint').textContent = !any ? 'Un círculo es un cuerpo. Las líneas son patas.'
    : !body ? (made ? 'Ponle alguna pata, que así no va a ninguna parte.' : strokes.length > 9 ? 'Demasiadas piezas. Deshaz alguna.' : 'Hazlo un poco más grande.')
    : open && !known ? `Cuerpo nuevo: aprenderá de cero. ${open.name} se queda guardado.`
    : tweaking ? (known ? 'Arrastra los puntos. No olvidará lo que sabe.' : 'Arrastra los puntos para colocar huesos y rodillas.')
    : known ? 'Muévele las articulaciones o ponle más patas.' : made?.simple ? `${body.J} músculos listos. Con tantas piezas, las patas van sin rodilla.` : `${body.J} músculos listos. Puedes seguir dibujando.`;
}
function setTweak(on: boolean) { tweaking = on; document.body.classList.toggle('tweak', on); button('tweak').setAttribute('aria-pressed', String(on)); }
const nodePx = (i: number): Pt => { const { skeleton: s, view: v } = made!; return [s.nodes[i][0] * v.scale + v.ox, s.nodes[i][1] * v.scale + v.oy]; };

// ───────── empujar al bicho ─────────
let shove: { id: number; from: Pt; to: Pt } | null = null; // el gesto en marcha: se tira del bicho y sale disparado hacia ahí
let hinted = false; try { hinted = localStorage.getItem('bicho:push') === '1'; } catch { /* sin almacenamiento */ }
/** Una vez por visita, cuando ya anda, se cuenta que se le puede empujar; quien ya lo ha hecho no lo vuelve a ver. */
function hint() { if (hinted || !trainer || !stage?.pushable || stage.foe || stage.record < 4 || stage.x < 3 || $('shout').classList.contains('on')) return; hinted = true; say('Tira de él para empujarlo', 2600); }
function pushed() { hinted = true; try { localStorage.setItem('bicho:push', '1'); } catch { /* sin almacenamiento */ } }
const toWorld = (p: Pt): Pt => { const c = stage!.camera(renderer.width, renderer.height); return [(p[0] - c.ax) / c.scale + c.x, (p[1] - c.ay) / c.scale + c.y]; };
const onCreature = (p: Pt, extra = 0) => { if (!trainer || !body || !stage?.pushable) return false; const s = stage.lead!, [x, y] = toWorld(p), near = body.height * 0.35 + 0.2 + extra; for (let i = 0; i < body.n; i++) if (Math.hypot(s.x[i] - x, s.y[i] - y) < near) return true; return false; };
/** Cuánto y hacia dónde: según lo que se arrastre; un toque suelto empuja hacia atrás. */
function force(from: Pt, to: Pt): Pt { const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy); if (d < 12) return [-2.6, -1.6]; const v = Math.min(6, 1.5 + d / 32); return [dx / d * v, dy / d * v]; }
function drawShove() {
  if (!shove) return; const { from: a, to: b } = shove, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 12) return;
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), r = 9 + Math.min(9, d / 16); pen.save(); pen.lineCap = pen.lineJoin = 'round';
  for (const [w, c] of [[11, '#04141bb0'], [5, '#ffd45e']] as const) { pen.strokeStyle = c; pen.lineWidth = w; pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.moveTo(b[0] - Math.cos(t - 0.6) * r * 1.6, b[1] - Math.sin(t - 0.6) * r * 1.6); pen.lineTo(...b); pen.lineTo(b[0] - Math.cos(t + 0.6) * r * 1.6, b[1] - Math.sin(t + 0.6) * r * 1.6); pen.stroke(); }
  pen.restore();
}
canvas.addEventListener('pointerdown', e => { if (training() && !shove && !e.button && onCreature([e.clientX, e.clientY], e.pointerType === 'mouse' ? 0.15 : 0.25)) { stage!.aiming = true; shove = { id: e.pointerId, from: [e.clientX, e.clientY], to: [e.clientX, e.clientY] }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => { if (shove?.id === e.pointerId) shove.to = [e.clientX, e.clientY]; else if (e.pointerType === 'mouse') canvas.style.cursor = training() && onCreature([e.clientX, e.clientY]) ? 'grab' : ''; });
canvas.addEventListener('pointerup', e => { if (shove?.id !== e.pointerId) return; const { from } = shove; shove = null; if (stage) stage.aiming = false; sound.wake(); if (trainer && stage?.lead && stage.push(near(from), ...force(from, [e.clientX, e.clientY]))) pushed(); });
canvas.addEventListener('pointercancel', e => { if (shove?.id === e.pointerId) { shove = null; if (stage) stage.aiming = false; } });
/** El bicho se ha movido desde que se le tocó: el golpe va a su punto más cercano. */
function near(p: Pt): Pt { const s = stage!.lead!, [x, y] = toWorld(p); let b = 0; for (let i = 1; i < body!.n; i++) if (Math.hypot(s.x[i] - x, s.y[i] - y) < Math.hypot(s.x[b] - x, s.y[b] - y)) b = i; return [s.x[b], s.y[b]]; }

let finger = -1; // quién está dibujando: los demás toques (la palma, otro dedo) no cuentan
canvas.addEventListener('pointerdown', e => {
  if (e.isPrimary && finger >= 0 && e.pointerType === 'touch') { current = null; grabbed = -1; } // no queda ningún otro dedo: el anterior se fue sin avisar
  if (current && current.length < 4) current = null; // lo primero en tocar no se ha movido: era la palma
  if (training() || current || grabbed >= 0 || e.button) return;
  const p: Pt = [e.clientX, e.clientY]; finger = e.pointerId; canvas.setPointerCapture(finger);
  if (!tweaking) { current = [p]; return; }
  let best = 34;
  made?.skeleton.nodes.forEach((_, i) => { const q = nodePx(i), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best) { best = d; grabbed = i; } });
});
let pointer: Pt | null = null, setAt = -9, hadBody = false; // setAt: cuándo cuajó el último trazo
canvas.addEventListener('pointermove', e => {
  if ((current || grabbed >= 0) && e.pointerId !== finger) return;
  const p: Pt = [e.clientX, e.clientY]; pointer = p;
  if (current) for (const q of e.getCoalescedEvents?.().concat(e) ?? [e]) { // todos los puntos intermedios, y con el pulso suavizado
    const l = current[current.length - 1], n: Pt = [l[0] + (q.clientX - l[0]) * 0.55, l[1] + (q.clientY - l[1]) * 0.55];
    if (Math.hypot(n[0] - l[0], n[1] - l[1]) > 2) current.push(n);
  }
  else if (grabbed >= 0 && made) {
    const from = made.view.raw[grabbed], before = edits; edits = [...edits.filter(d => d.from !== from && Math.hypot(d.from[0] - from[0], d.from[1] - from[1]) > 1), { from, to: p }]; touched = true;
    rebuild(); if (!body) { edits = before; rebuild(); }
  }
});
/** ¿Se va a cerrar este trazo y a convertirse en cuerpo? Mismo criterio que al construir el esqueleto. */
function closing(s: Pt[]): boolean {
  let L = 0, A = 0; s.forEach((p, i) => { const q = s[(i + 1) % s.length]; A += p[0] * q[1] - q[0] * p[1]; if (i < s.length - 1) L += Math.hypot(q[0] - p[0], q[1] - p[1]); });
  return L > 90 && Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < 0.2 * L && Math.abs(A / 2) / (L * L) > 0.02;
}
const lift = (e: PointerEvent) => {
  sound.wake(); if (e.pointerId !== finger) return; finger = -1;
  if (current) {
    if (e.type === 'pointerup') current.push([e.clientX, e.clientY]);
    const good = current.length > 3; hadBody = !!body; if (good) { touched = true; strokes.push(current); setAt = performance.now() / 1000; sound.stroke(strokes.length - 1); }
    current = null; rebuild();
  }
  grabbed = -1;
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !training() && !dialog.open && !mine.open && strokes.length) { e.preventDefault(); button('undo').click(); } });
button('undo').onclick = () => { touched = true; if (tweaking && edits.length) edits.pop(); else { strokes.pop(); if (!strokes.length) edits = []; } rebuild(); };
button('clear').onclick = () => blank();
button('tweak').onclick = () => { setTweak(!tweaking); rebuild(); };
{ const b = document.createElement('button'); b.className = 'mine'; b.textContent = 'Mis bichos'; $('examples').append(b); }
for (const name in EXAMPLES) {
  const b = document.createElement('button'); b.textContent = name; $('examples').insertBefore(b, $('examples').lastChild);
  b.onclick = () => { const k = Math.min(innerWidth / 420, innerHeight / 470); edits = []; strokes = EXAMPLES[name].map(s => s.map(p => [innerWidth / 2 + (p[0] - 200) * k, innerHeight * 0.47 + (p[1] - 155) * k])); hadBody = false; setAt = performance.now() / 1000; sound.wake(); sound.stroke(4); rebuild(); };
}

let skin: SkinId = 'menta';
for (const id of Object.keys(SKINS) as SkinId[]) {
  const l = document.createElement('label'); l.title = SKINS[id].name; l.style.setProperty('--c', SKINS[id].css);
  l.innerHTML = `<input type="radio" name="skin" value="${id}" aria-label="${SKINS[id].name}"><i></i>`; l.querySelector('input')!.onchange = () => { setSkin(id); if (open) open.skin = id; }; $('skins').append(l);
}
function setSkin(id: SkinId) { skin = id; document.querySelector<HTMLInputElement>(`#skins input[value=${id}]`)!.checked = true; }
setSkin(skin);

// ───────── nacer ─────────
const NAMES = ['Trueno', 'Paco', 'Señor Patas', 'Croqueta', 'Turbo', 'Manolo', 'Bestia', 'Churro', 'Lentejo', 'Pantuflo', 'Rayo', 'Gominola', 'Don Pepe', 'Chispas', 'Albóndiga', 'Tornado', 'Calcetín', 'Mofli', 'Zancudo', 'Berberecho'];
const ABOUT: Record<WorldId, string> = { llano: 'Para empezar', montana: 'Cuestas serias', hielo: 'Resbala muchísimo', luna: 'Saltos enormes' };
const PLACE: Record<WorldId, string> = { llano: 'el Llano', montana: 'la Montaña', hielo: 'el Hielo', luna: 'la Luna' };
const dialog = $<HTMLDialogElement>('birth'), nameBox = $<HTMLInputElement>('name');
const suggest = () => { // sin repetir los que ya tienes, mientras queden
  const free = NAMES.filter(n => n !== nameBox.value && !all.some(c => c.name === n)), from = free.length ? free : NAMES; nameBox.value = from[Math.floor(Math.random() * from.length)];
};
for (const w of Object.values(WORLDS)) {
  const card = document.createElement('label'); card.className = `world w-${w.id}`;
  card.innerHTML = `<input type="radio" name="world" value="${w.id}">${w.name}<small>${ABOUT[w.id]}</small>`; $('worlds').append(card);
  const chip = document.createElement('button'); chip.textContent = w.name; chip.dataset.world = w.id; chip.onclick = () => { if (stage?.world !== w.id) enter(w.id); }; $('switch').append(chip);
}
document.querySelector<HTMLInputElement>('input[name=world]')!.checked = true;
button('dice').onclick = suggest;
button('alive').onclick = () => {
  sound.wake(); if (!body || !made) return;
  const kin = relation();
  if (open && kin !== 'new') { // sigue siendo él: directo a correr
    if (kin === 'tweaked') tweak(open, drawing());
    made.skeleton = open.skeleton; body = rig(open.skeleton); enter(open.world); return;
  }
  if (open || !nameBox.value) suggest();
  if (duel) document.querySelector<HTMLInputElement>(`input[name=world][value=${duel.world}]`)!.checked = true;
  dialog.returnValue = ''; dialog.showModal(); button('start').focus();
};
const drawing = () => ({ size: [innerWidth, innerHeight] as [number, number], strokes, edits, skeleton: made!.skeleton });
dialog.onclose = () => {
  if (dialog.returnValue !== 'yes' || !body || !made) return;
  const world = document.querySelector<HTMLInputElement>('input[name=world]:checked')!.value as WorldId;
  open = { ...structuredClone(drawing()), id: Date.now().toString(36), name: nameBox.value.trim() || 'Sin nombre', skin, world, memories: {}, before: null, touched: Date.now() };
  all.push(open); enter(world);
};

// ───────── mis bichos ─────────
const lab = new Lab($('lab'), on => document.body.classList.toggle('lab', on));
button('brain').onclick = () => lab.open();
function toDraw() { $('options').hidePopover?.(); lab.close(); leave(); renderer.fade = 0; renderer.setWorld('llano'); $('shout').classList.remove('on'); document.body.dataset.screen = 'draw'; }
function blank() { toDraw(); open = null; strokes = []; edits = []; nameBox.value = ''; touched = false; setTweak(false); setSkin(fresh()); rebuild(); save(); }
/** El color menos visto entre los guardados, para que cada bicho nazca distinto. */
function fresh(): SkinId { const uses = (id: SkinId) => all.filter(c => c.skin === id).length + (duel && skinOf(duel) === id ? 50 : 0); return (Object.keys(SKINS) as SkinId[]).reduce((a, b) => uses(b) < uses(a) ? b : a); }
/** Pone un bicho guardado en el lienzo tal como se dibujó. */
function load(c: Creature) { open = c; strokes = structuredClone(c.strokes); edits = structuredClone(c.edits); [lastW, lastH] = c.size; nameBox.value = c.name; touched = false; setSkin(c.skin); setTweak(false); fit(); rebuild(); }
function play(c: Creature) { leave(); load(c); if (!made) return; made.skeleton = c.skeleton; body = rig(c.skeleton); enter(duel ? duel.world : c.world); }
const mine = $<HTMLDialogElement>('mine');
function showMine() {
  remember();
  fillList(mine.querySelector('ul')!, all, open, c => { sound.wake(); mine.close(); if (c !== open || !trainer) play(c); }, c => {
    all = all.filter(o => o !== c); if (c === open) blank(); save(); rebuild(); if (all.length) showMine(); else mine.close();
  });
  button('race-all').hidden = racers().length < 2; if (!mine.open) mine.showModal();
}
for (const b of document.querySelectorAll<HTMLElement>('.mine')) b.onclick = showMine;
button('mine-close').onclick = () => mine.close(); button('another').onclick = () => { mine.close(); blank(); };

// ───────── entrenar ─────────
let trainer: Trainer | null = null, stage: Stage | null = null, shoutTimer = 0;
let soundOff = false; try { soundOff = localStorage.getItem('bicho:mute') === '1'; } catch { /* sin almacenamiento */ }
const sound = new Sound(soundOff);
let warned = false;
function save() {
  all = merge(all, open); const ok = store({ open: open?.id ?? null, draft: { size: [innerWidth, innerHeight], strokes, edits, skin }, list: all });
  if (!ok && !warned && trainer) { warned = true; say('Este navegador no deja guardar. Si cierras la pestaña, se pierde.', 6000); }
}
function remember() {
  if (open && stage?.first && trainer?.best) { open.memories[stage.world] = { mind: trainer.best.genes, first: stage.first, record: stage.mark, gens: base + trainer.gen, tries: trainer.tries, reach: trainer.best.distance, family: thin(trainer.best.line).map(k => ({ ...k, gen: k.gen + base })) }; open.touched = Date.now(); }
  save();
}
let kept: Stage['options'] | undefined; // clones, fantasma y cámara lenta se mantienen entre carreras
let base = 0; // generaciones de sesiones anteriores en este mundo
const say = (text: string, ms: number) => { const el = $('shout'); el.textContent = text; el.classList.add('on'); clearTimeout(shoutTimer); shoutTimer = window.setTimeout(() => el.classList.remove('on'), ms); };
function leave() {
  if (stage) { remember(); kept = stage.options; }
  trainer?.stop(); trainer = null; stage = null; derby = null; lab.detach();
}
function enter(world: WorldId) {
  if (!body || !made || !open) return;
  const options = stage?.options ?? kept, previous = open.world; leave(); open.world = world;
  const known = open.memories[world], seed = known?.mind ?? open.memories[previous]?.mind; base = known?.gens ?? 0;
  const old = open.before, oldMind = old?.memories[world]?.mind, oldRig = old && rig(old.skeleton);
  trainer = new Trainer({ skeleton: made.skeleton, world, seed }, known?.tries, known?.family?.map(k => ({ ...k, gen: k.gen - base })));
  stage = new Stage(body, world, trainer, SKINS[skin], { mind: seed, first: known?.first, gens: base, record: known?.record ?? 0, rival: oldMind && oldRig ? { rig: oldRig, genes: oldMind } : undefined }, sound, say);
  if (options) stage.options = options;
  if (duel?.world === world) stage.foe = foeOf(duel, skin);
  lab.attach(stage, trainer, made.skeleton);
  renderer.setWorld(world); document.body.dataset.screen = 'train';
  $('who').textContent = open.name;
  for (const b of $('switch').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.world === world));
  for (const [id, key] of TOGGLES) button(id).setAttribute('aria-pressed', String(stage.options[key]));
}
const TOGGLES = [['clones', 'clones'], ['first', 'first'], ['slow', 'slow']] as const;
for (const [id, key] of TOGGLES) button(id).onclick = () => { if (stage) button(id).setAttribute('aria-pressed', String(stage.options[key] = !stage.options[key])); };
button('push').onclick = () => { pushed(); $('options').hidePopover?.(); // que se vea el golpe
  const s = stage?.lead; if (s && !stage!.push(s.center(), -2.6, -1.6) && stage!.trial) say('En los experimentos no se empuja', 1300); };
button('latest').onclick = () => stage?.next();
button('sound').onclick = () => { const off = sound.toggle(); button('sound').setAttribute('aria-pressed', String(!off)); try { localStorage.setItem('bicho:mute', off ? '1' : '0'); } catch { /* sin almacenamiento */ } };
button('sound').setAttribute('aria-pressed', String(!sound.muted));
const retouch = () => { toDraw(); if (open) load(open); setTweak(true); rebuild(); };
button('retouch').onclick = retouch;

/** Aviso sobre los botones: qué tal el retoque, o que ya no mejora. */
let shown = '';
function card() {
  if (!stage) return;
  let text = '', up = false; const actions: [string, () => void][] = [];
  if (!trainer) {
    if (!duel) return; const d = duel;
    text = `${d.name} te reta en ${PLACE[d.world]}: ${metres(d.mark)} m en 10 segundos.`;
    actions.push(['Ahora no', () => { endDuel(); if (open) { toDraw(); load(open); } else blank(); }]); if (all.length) actions.push(['Elegir uno mío', showMine]); actions.push(['Dibujar un rival', () => { sound.wake(); keepDuel(); blank(); }]);
  } else if (!open) return;
  else if (trainer.blocked) text = 'Aquí el navegador no deja entrenar. Prueba a abrir el juego en otra pestaña o en otro navegador.';
  else if (trainer.broken) { text = 'Hay que volver a cargar la página para seguir entrenando.'; actions.push(['Volver a cargar', () => { remember(); try { sessionStorage.setItem(RESUME, '1'); } catch { /* sin almacenamiento */ } location.reload(); }]); }
  else if (stage.foe && duel) {
    const n = duel.name, d = stage.foeDelta, best = stage.foeBest; up = best > 0;
    text = up ? `¡Has ganado a ${n} por ${metres(best)} m!` : d === null ? `Contra ${n}: ${metres(duel.mark)} m.` : `Te faltan ${metres(-best)} m para ganar a ${n}.${trainer.stuck ? ' Ya casi no mejora: prueba a retocarle las patas.' : ''}`;
    if (trainer.asleep && !up) actions.push(['Seguir entrenando', () => trainer!.wake()]);
    actions.push([up ? 'Terminar' : 'Dejar el reto', () => { endDuel(); stage!.foe = null; }]); if (up) actions.push(['Devolver el reto', dare]);
  } else if (open.before && stage.rival) {
    const d = stage.delta; up = (d ?? 0) > 0.05;
    text = d === null ? 'Se está adaptando al retoque.' : `${versus(d)}${trainer.stuck ? ' Ya casi no mejora.' : d < 0 ? ' Dale unas rondas más.' : ''}`;
    actions.push(['Volver al de antes', () => { const c = open!; leave(); revert(c); play(c); }], ['Me lo quedo', () => { open!.before = null; stage!.rival = null; stage!.delta = null; save(); }]);
  } else if (trainer.asleep) { text = 'Ya no mejora, así que está descansando. ¿Y si le cambias las patas?'; actions.push(['Seguir entrenando', () => trainer!.wake()]); }
  else if (trainer.stuck) text = 'Ya casi no mejora. Prueba a retocarle las patas.';
  const key = text + actions.map(a => a[0]); if (key === shown) return; shown = key;
  const el = $('card'), p = el.querySelector('p')!; el.hidden = !text; p.textContent = text; p.className = up ? 'up' : '';
  el.querySelector('div')!.replaceChildren(...actions.map(([label, run]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = run; b.className = label === 'Dibujar un rival' || label === 'Volver a cargar' || label === 'Devolver el reto' ? 'main' : ''; return b; }));
}

// ───────── retos ─────────
const skinOf = (d: Duel): SkinId => (Object.keys(SKINS) as SkinId[])[d.skin] ?? 'menta';
const other = (id: SkinId): SkinId => id === 'mandarina' ? 'cielo' : 'mandarina'; // para que en un duelo nunca vayan del mismo color
function foeOf(d: Duel, mine?: SkinId): Foe { const id = skinOf(d); return { rig: rig(d.skeleton)!, genes: d.genes, name: d.name, skin: SKINS[id === mine ? other(id) : id] }; }
/** El reto aceptado sobrevive a cerrar la pestaña. */
function keepDuel() { try { localStorage.setItem('bicho:duel', encode(duel!)); } catch { /* sin almacenamiento */ } }
function endDuel() { duel = null; try { localStorage.removeItem('bicho:duel'); } catch { /* sin almacenamiento */ } }
/** Manda al que llega más lejos de todos los que han ido en cabeza. */
function dare() {
  if (!open || !stage || !trainer) return;
  const known = open.memories[stage.world]?.mind, all = [...trainer.champions.map(c => c.genes), ...(known ? [known] : [])]; if (!all.length) return;
  const world = stage.world, skeleton = open.skeleton, best = all.map(genes => ({ genes, d: race({ skeleton, genes, world }) })).reduce((a, b) => b.d > a.d ? b : a);
  const link = `${location.origin}${location.pathname}#r=${encode({ skeleton, genes: best.genes, world, name: open.name, skin: Object.keys(SKINS).indexOf(open.skin), gens: base + trainer.gen })}`;
  const title = `${open.name} hace ${metres(best.d)} m en ${PLACE[world]}`; $('share-title').textContent = title; $<HTMLInputElement>('share-link').value = link; $('share-note').hidden = top === self && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname); // en casa o dentro de otra página, el enlace no le abre a nadie más
  button('share-copy').textContent = 'Copiar enlace'; button('share-send').hidden = !navigator.share;
  button('share-send').onclick = () => { navigator.share({ title: 'Bicho', text: `${title}. ¿Le ganas?`, url: link }).catch(() => { /* ha cerrado el menú */ }); };
  shareBox.showModal(); button('share-copy').focus();
}
const shareBox = $<HTMLDialogElement>('share'); button('dare').onclick = dare; button('share-close').onclick = () => shareBox.close();
button('share-copy').onclick = async () => {
  const box = $<HTMLInputElement>('share-link'); let ok = true;
  try { await navigator.clipboard.writeText(box.value); } catch { box.focus(); box.select(); ok = document.execCommand('copy'); }
  button('share-copy').textContent = ok ? '¡Copiado!' : 'Cópialo a mano';
};
// ───────── vídeo ─────────
let filming = false, film: { blob: Blob; url: string } | null = null;
const filmBox = $<HTMLDialogElement>('film'), clip = new Clip($<HTMLCanvasElement>('film-view')), player = $<HTMLVideoElement>('film-play');
async function shoot() {
  if (!open || !stage?.first || !trainer || !body) return;
  const mind = trainer.best?.genes ?? open.memories[stage.world]?.mind; if (!mind) return;
  const name = open.name; shareBox.close(); dropFilm(); $('film-title').textContent = 'Haciendo el vídeo…'; $('film-view').hidden = false; player.hidden = true; button('film-save').hidden = button('film-send').hidden = true;
  filmBox.showModal(); filming = true; trainer.run(false);
  const blob = await clip.record({ rig: body, world: stage.world, skin: SKINS[skin], name, first: stage.first, best: mind, herd: trainer.sample(12), gens: base + trainer.gen }, p => { $('film-bar').style.transform = `scaleX(${p})`; }).catch(() => null);
  filming = false; trainer?.run(!document.hidden); if (!filmBox.open) return;
  if (!blob) { $('film-title').textContent = 'No se ha podido hacer el vídeo. Prueba otra vez.'; return; }
  film = { blob, url: URL.createObjectURL(blob) }; const file = new File([blob], `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'bicho'}.mp4`, { type: blob.type });
  $('film-title').textContent = '¡Listo!'; $('film-view').hidden = true; player.hidden = false; player.src = film.url; player.muted = sound.muted; void player.play().catch(() => { player.muted = true; return player.play(); }).catch(() => { /* esperará a que le den */ }); // sin un clic reciente, algunos solo dejan arrancar en silencio
  button('film-save').hidden = false; button('film-save').onclick = () => { const a = document.createElement('a'); a.href = film!.url; a.download = file.name; a.click(); };
  button('film-send').hidden = !navigator.canShare?.({ files: [file] }); button('film-send').onclick = () => { navigator.share({ files: [file] }).catch(() => { /* ha cerrado el menú */ }); };
}
function dropFilm() { player.pause(); player.removeAttribute('src'); if (film) URL.revokeObjectURL(film.url); film = null; }
filmBox.onclose = () => { clip.cancel(); dropFilm(); }; button('film-close').onclick = () => filmBox.close(); button('share-film').onclick = shoot; button('share-film').hidden = true; void support().then(ok => { button('share-film').hidden = !ok; });

// ───────── carrera entre todos ─────────
let derby: Derby | null = null, rows = new Map<string, HTMLLIElement>();
const racers = () => all.filter(c => Object.keys(c.memories).length);
/** Cada uno corre con lo que aprendió en ese mundo o, si no lo ha pisado, con lo que sepa de otro. */
function startDerby(world: WorldId) {
  const reach = (c: Creature) => c.memories[world] ? mark(c.memories[world]) : -1, ids = Object.keys(SKINS) as SkinId[], taken = new Set<SkinId>();
  const list = racers().sort((a, b) => reach(b) - reach(a)).slice(0, ids.length).flatMap((c): Entrant[] => {
    const r = rig(c.skeleton), m = c.memories[world] ?? c.memories[c.world] ?? Object.values(c.memories)[0]; if (!r || !m) return [];
    const id = taken.has(c.skin) ? ids.find(s => !taken.has(s))! : c.skin; taken.add(id); return [{ name: c.name, rig: r, genes: m.mind, skin: SKINS[id] }];
  });
  if (list.length > 1) runDerby(world, list, false);
}
/** El bicho de ahora contra los antepasados que marcaron su historia, del primero al último. */
function startFamily() {
  if (!open || !body || !trainer?.best || !stage) return; const line = trainer.best.line, picks = milestones(line, 6), now = SKINS[skin], name = open.name, r = body; if (picks.length < 2) return;
  runDerby(stage.world, picks.map((i, k): Entrant => ({ name: i === line.length - 1 ? name : `Generación ${line[i].gen + base}`, rig: r, genes: line[i].genes, skin: between(PAST, now, k / (picks.length - 1)) })), true);
}
let cast: Entrant[] | null = null; // los antepasados que corren: se guardan para repetir
function runDerby(world: WorldId, list: Entrant[], family: boolean) {
  cast = family ? list : null; $('derby-switch').hidden = family; // solo aprendieron a correr en este mundo
  lab.close(); leave(); derby = new Derby(world, list); renderer.setWorld(world); document.body.dataset.screen = 'derby'; $('shout').classList.remove('on');
  for (const b of $('derby-switch').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.world === world));
  rows = new Map(derby.ranking().map(p => { const li = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('b'), x = document.createElement('span'); dot.style.background = p.css; name.textContent = p.name; li.append(dot, name, x); return [p.css, li]; }));
  $('ranking').replaceChildren(...rows.values()); $('ranking').classList.remove('done');
}
function showRanking() {
  derby!.ranking().forEach((p, i) => { const li = rows.get(p.css)!; li.style.transform = `translateY(calc(${i} * var(--row)))`; li.dataset.place = String(i); li.lastElementChild!.textContent = `${metres(p.x)} m`; });
  if (derby!.done && !$('ranking').classList.contains('done')) { $('ranking').classList.add('done'); sound.record(); }
}
for (const w of Object.values(WORLDS)) { const b = document.createElement('button'); b.textContent = w.name; b.dataset.world = w.id; b.onclick = () => startDerby(w.id); $('derby-switch').append(b); }
button('race-all').onclick = () => { sound.wake(); mine.close(); startDerby(home()); };
/** Donde más bichos han entrenado. */
const home = () => (Object.keys(WORLDS) as WorldId[]).map(w => ({ w, n: racers().filter(c => c.memories[w]).length + (stage?.world === w ? 0.5 : 0) })).reduce((a, b) => b.n > a.n ? b : a).w;
button('derby-again').onclick = () => { if (!derby) return; if (cast) runDerby(derby.world, cast, true); else startDerby(derby.world); };
lab.onFamily = startFamily;
button('derby-close').onclick = () => { if (open) play(open); else blank(); };

/** Al abrir un enlace, primero se ve correr al rival. */
function challenged(): boolean {
  const code = /^#r=([\w-]+)/.exec(location.hash)?.[1]; if (!location.hash.startsWith('#r')) return false;
  history.replaceState(null, '', location.pathname + location.search); const d = code ? decode(code) : null;
  if (!d) { say('Ese enlace llega roto. Pide que te lo manden otra vez.', 5000); return false; }
  lab.close(); leave(); for (const el of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) el.close();
  duel = d; keepDuel(); const foe = foeOf(d), mind = { genes: d.genes };
  stage = new Stage(foe.rig, d.world, { best: mind, ready: true, gen: 0, sample: () => [] }, foe.skin, { mind: d.genes, first: d.genes, gens: Math.max(1, d.gens), record: 0 }, sound, () => {});
  renderer.setWorld(d.world); document.body.dataset.screen = 'watch'; $('who').textContent = d.name; $('shout').classList.remove('on'); return true;
}
addEventListener('hashchange', challenged);
document.addEventListener('click', () => sound.wake(), true); // Safari corta el sonido al cambiar de app: cualquier toque lo recupera
document.addEventListener('visibilitychange', () => { trainer?.run(!document.hidden); sound.rest(document.hidden); if (document.hidden) remember(); });
addEventListener('pagehide', remember); setInterval(() => { if (trainer) remember(); }, 5000);

// ───────── bucle ─────────
let lastW = innerWidth, lastH = innerHeight;
function fit() {
  const w = innerWidth, h = innerHeight, pts = [...strokes.flat(), ...edits.flatMap(e => [e.from, e.to])];
  if (pts.length && (w !== lastW || h !== lastH)) { // el dibujo se recoloca y, si no cabe, encoge
    const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const k = Math.min(1, w * 0.9 / (x1 - x0), h * 0.55 / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, move = (p: Pt): Pt => [w / 2 + (p[0] - cx) * k, h * 0.46 + (p[1] - cy) * k];
    strokes = strokes.map(s => s.map(move)); edits = edits.map(e => ({ from: move(e.from), to: move(e.to) })); current = null; rebuild();
  }
  lastW = w; lastH = h; renderer.resize(w, h); lab.layout(); const d = Math.min(2, devicePixelRatio || 1); over.width = w * d; over.height = h * d; pen.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', fit);

function drawSketch(time: number) {
  const r = renderer, w = r.width, h = r.height, px = { x: 0, y: 0, scale: 1, ax: 0, ay: 0 };
  r.begin({ x: time * 0.12, y: 0, scale: h / 4, ax: w / 2, ay: h * 1.2 }, time, false);
  const line = (s: Pt[], a: number, size = 3.2) => { for (let i = 1; i < s.length; i++) r.cap(...s[i - 1], ...s[i], size, SKINS[skin].edge, a); };
  if (!strokes.length && !current) { // un garabato de muestra que se dibuja solo
    const k = Math.min(w, h) / 470, all = EXAMPLES.Pollo, total = all.reduce((n, s) => n + s.length - 1, 0), t = time % 7; let left = Math.min(1, t / 4) * total;
    for (const s of all) for (let i = 1; i < s.length; i++, left--) { const f = Math.min(1, left); if (f <= 0) break; const q = (p: Pt): Pt => [w / 2 + (p[0] - 215) * k, h * 0.45 + (p[1] - 155) * k], a = q(s[i - 1]), b = q(s[i]);
      r.cap(...a, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 3, SKINS[skin].edge, 0.5 * Math.min(1, (7 - t) * 1.4)); }
  }
  const age = time - setAt, set = Math.min(1, age / 0.35); // recién dibujado: el trazo cuaja en gelatina y rebota
  if (body && made) {
    const v = made.view, still = tweaking || matchMedia('(prefers-reduced-motion: reduce)').matches, wob = still || age > 1.5 ? 0 : Math.exp(-age * 4.5) * Math.sin(age * 17) * 0.13;
    const y = body.y.map((n, i) => n * (1 + wob) + (still ? 0 : 0.012 * Math.sin(time * 2.2 + body!.x[i] * 3))), x = body.x.map(n => n * (1 - wob));
    const h = body.headLoop >= 0 ? body.sk.chains[body.headLoop].ids : [body.head], hx = h.reduce((s, i) => s + body!.x[i], 0) / h.length * v.scale + v.ox, hy = h.reduce((s, i) => s + body!.y[i], 0) / h.length * v.scale + v.oy;
    const dx = pointer ? pointer[0] - hx : 0, dy = pointer ? pointer[1] - hy : 0, far = Math.max(70, Math.hypot(dx, dy)); // te sigue con la mirada
    r.creature(body, x, y, { x: 0, y: 0, scale: v.scale, ax: v.ox, ay: v.oy }, { blink: time % 3.4 < 0.12 ? 0.05 : 1, sad: 0, mouth: age < 0.9 ? 0.8 : 0.25, lookX: pointer ? dx / far : Math.sin(time * 0.8), lookY: pointer ? dy / far : 0.2 * Math.cos(time * 0.6), skin: SKINS[skin], alpha: hadBody ? 1 : set });
    if (set < 1 && !current) for (const s of hadBody ? strokes.slice(-1) : strokes) line(s, 0.9 * (1 - set));
    if (tweaking) for (let i = 0; i < body.n; i++) { const [a, b] = nodePx(i); r.cap(a, b, a, b, i === grabbed ? 13 : 9, [1, 0.8, 0.3], i === grabbed ? 0.9 : 0.55); r.cap(a, b, a, b, 4, [1, 1, 1], 0.9); }
  } else for (const s of strokes) line(s, 0.9);
  if (current) {
    line(current, 1, 3.6);
    if (closing(current)) { // se cerrará solo: enséñalo antes de soltar
      const a = current[0], b = current[current.length - 1], n = Math.floor(Math.hypot(a[0] - b[0], a[1] - b[1]) / 11);
      for (let i = 1; i < n; i++) { const x = b[0] + (a[0] - b[0]) * i / n, y = b[1] + (a[1] - b[1]) * i / n; r.cap(x, y, x, y, 2.4, [1, 0.8, 0.3], 0.9); }
      const q = 8 + 2 * Math.sin(time * 9); r.cap(...a, ...a, q, [1, 0.8, 0.3], 0.9);
    }
  }
  r.flush(px, !tweaking); r.end();
}
let last = 0, frames = 0, slowFrames = 0, warm = 0;
function adapt(dt: number) { // si no llega a ~45 fps de forma sostenida, baja la resolución antes que la fluidez
  if (document.hidden || dt > 0.25) { warm = 0; return; }
  if (++warm < 60) return;
  slowFrames += dt > 1 / 45 ? 1 : 0;
  if (warm % 90 === 0) { if (slowFrames > 45 && renderer.density > 0.6) renderer.resize(innerWidth, innerHeight, Math.max(0.6, renderer.density * 0.8)); slowFrames = 0; }
}
function frame(ms: number) {
  if (filming) { last = ms / 1000; warm = 0; requestAnimationFrame(frame); return; } // toda la potencia, para el vídeo
  const time = ms / 1000, gap = time - last, dt = Math.min(0.05, gap); last = time; adapt(gap); pen.clearRect(0, 0, renderer.width, renderer.height);
  if (derby) { derby.update(dt); drawLabels(pen, derby.draw(renderer, time), derby, renderer.width, renderer.height); if (++frames % 6 === 0) showRanking(); }
  else if (stage) {
    stage.update(dt); drawLabels(pen, stage.draw(renderer, time), stage, renderer.width, renderer.height); lab.overlay(pen, stage.camera(renderer.width, renderer.height)); drawShove(); lab.draw(time, dt);
    if (++frames % 3 === 0) {
      $('meters').textContent = `${metres(stage.x)} m`; $('gen').textContent = !trainer ? `${stage.gen.toLocaleString('es-ES')} generaciones entrenando` : stage.lead ? `Generación ${stage.gen} · ${trainer.tries.toLocaleString('es-ES')} intentos` : 'Naciendo…';
      button('dare').disabled = !stage.lead; if (trainer) drawGraph($<HTMLCanvasElement>('graph'), trainer.history); if (trainer && stage.lead && !lab.isOpen) drawBrain(document.querySelector('#brain canvas')!, stage.lead); card(); hint();
    }
  } else drawSketch(time);
  requestAnimationFrame(frame);
}
renderer.density = Math.min(devicePixelRatio || 1, 1.5); 
const saved = restore(); all = saved.list; const last0 = all.find(c => c.id === saved.open);
if (last0) load(last0);
if (saved.draft) { // puede haber cambios a medias sobre el bicho abierto
  touched = !!last0 && JSON.stringify([saved.draft.strokes, saved.draft.edits]) !== JSON.stringify([last0.strokes, last0.edits]);
  if (!last0 || touched) { strokes = saved.draft.strokes; edits = saved.draft.edits; [lastW, lastH] = saved.draft.size; setSkin(saved.draft.skin in SKINS ? saved.draft.skin : skin); }
}
try { const code = localStorage.getItem('bicho:duel'); if (code) duel = decode(code); } catch { /* sin almacenamiento */ }
fit(); rebuild(); challenged(); requestAnimationFrame(frame);
// en segundo plano, el sistema puede quitarle la gráfica a la página: se recarga y se sigue por donde iba
const RESUME = 'bicho:resume';
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault(); const again = performance.now() < 8000; remember(); // si se pierde nada más cargar, recargar sería un bucle
  if (again) { trainer?.stop(); $('broken').textContent = 'La tarjeta gráfica no responde. Cierra otras pestañas y vuelve a cargar la página.'; $('broken').hidden = false; return; }
  try { if (document.body.dataset.screen === 'train') sessionStorage.setItem(RESUME, '1'); } catch { /* sin almacenamiento */ } location.reload();
});
try { if (sessionStorage.getItem(RESUME)) { sessionStorage.removeItem(RESUME); if (open) play(open); } } catch { /* sin almacenamiento */ }
// en local solo si se pide (?sw), para no dejar una copia vieja pegada a ese puerto
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search === '?sw')) void navigator.serviceWorker.register('/sw.js').catch(() => { /* sin copia local, pero se juega igual */ });

// iOS 15 no sabe dibujar rectángulos redondeados: se quedan con esquinas
if (!Reflect.has(CanvasRenderingContext2D.prototype, 'roundRect')) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x!, y!, w!, h!); };
// sin menús emergentes propios (iOS 16 y anteriores): se abre y se cierra a mano
if (!Reflect.has(HTMLElement.prototype, 'popover')) {
  const menu = $('options'), more = button('more'), show = (on: boolean) => { menu.classList.toggle('open', on); menu.hidden = !on; }; show(false);
  document.addEventListener('click', e => { const t = e.target as Node; if (more.contains(t)) show(menu.hidden !== false); else if (!menu.contains(t) || t === button('push')) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
}

// ───────── teclado y lectores de pantalla ─────────
let keyed = false; // si se está usando el teclado: solo entonces se mueve el foco
addEventListener('keydown', () => { keyed = true; }, true); addEventListener('pointerdown', () => { keyed = false; }, true);
const seen = (e: Element | null) => !!e && e !== document.body && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !(e as HTMLButtonElement).disabled;
const FIRST: Record<string, string[]> = { draw: ['#alive', '#undo', '#examples button'], train: ['#brain', '#retouch'], watch: ['#card button'], derby: ['#derby-again'] };
/** Al cambiar de pantalla, lo que tenía el foco desaparece: pasa a la acción principal de la nueva. */
new MutationObserver(() => requestAnimationFrame(() => {
  const screen = document.body.dataset.screen!, name = $('who').textContent;
  $('gl').setAttribute('aria-label', screen === 'draw' ? 'Lienzo para dibujar con el ratón o el dedo. Debajo hay bichos ya hechos.' : screen === 'derby' ? cast ? 'Carrera contra sus antepasados' : 'Carrera entre tus bichos' : `${name} ${screen === 'watch' ? 'corriendo' : `aprendiendo a andar en ${PLACE[stage?.world ?? 'llano']}`}`);
  if (!keyed || document.querySelector('dialog[open]') || seen(document.activeElement)) return;
  FIRST[screen]?.flatMap(q => [...document.querySelectorAll<HTMLElement>(q)]).find(seen)?.focus();
})).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-screen', 'hidden', 'open'] });
