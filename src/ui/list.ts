import { T } from '../i18n';
import { WORLDS } from '../core/worlds';
import { SKINS } from '../view/palettes';
import { metres } from '../view/stage';
import { mark, type Creature } from './creatures';

function portrait(c: Creature): HTMLCanvasElement {
  const el = document.createElement('canvas'), W = 176, H = 128; el.width = W; el.height = H; el.setAttribute('aria-hidden', 'true');
  const g = el.getContext('2d')!, N = c.skeleton.nodes, X = N.map(p => p[0]), Y = N.map(p => p[1]);
  const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = Math.min((W - 36) / (x1 - x0 || 1), (H - 36) / (y1 - y0 || 1));
  const at = (i: number): [number, number] => [(X[i] - (x0 + x1) / 2) * k + W / 2, (Y[i] - (y0 + y1) / 2) * k + H / 2];
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = SKINS[c.skin].css; g.lineWidth = 13;
  let head = { x: 1e9, y: 0, v: -1e9 };
  for (const { ids, closed } of c.skeleton.chains) {
    g.beginPath(); ids.forEach(i => g.lineTo(...at(i)));
    if (closed) {
      g.closePath(); g.fill();
      const p = ids.map(at), x = p.reduce((s, q) => s + q[0], 0) / p.length, y = p.reduce((s, q) => s + q[1], 0) / p.length; if (x - 1.5 * y > head.v) head = { x, y, v: x - 1.5 * y };
    }
    g.stroke();
  }
  if (head.v < -1e8) { const i = N.reduce((b, p, j) => p[0] - 2 * p[1] > N[b][0] - 2 * N[b][1] ? j : b, 0), [x, y] = at(i); head = { x, y, v: 0 }; }
  for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(head.x + 4 + s * 8, head.y - 3, 8, 0, 7); g.fill(); g.fillStyle = '#06141c'; g.beginPath(); g.arc(head.x + 6 + s * 8, head.y - 3, 4, 0, 7); g.fill(); }
  return el;
}

/** Rellena la lista de bichos guardados, los más recientes primero. */
export function fillList(box: HTMLElement, all: Creature[], open: Creature | null, pick: (c: Creature) => void, remove: (c: Creature) => void) {
  box.replaceChildren(...[...all].sort((a, b) => b.touched - a.touched).map(c => {
    const li = document.createElement('li'), go = document.createElement('button'), text = document.createElement('span'), name = document.createElement('b'), marks = document.createElement('small'), del = document.createElement('button');
    name.textContent = c.name;
    marks.textContent = Object.values(WORLDS).filter(w => mark(c.memories[w.id]) > 0.1).map(w => `${T.worlds[w.id]}\u00a0${metres(mark(c.memories[w.id]))}\u00a0m`).join('\u00a0· ') || T.noMark;
    text.append(name, marks); go.className = 'pick'; go.append(portrait(c), text); go.onclick = () => pick(c); if (c === open) go.setAttribute('aria-current', 'true');
    del.type = go.type = 'button'; del.className = 'del'; del.textContent = T.remove; del.setAttribute('aria-label', T.erase(c.name));
    del.onclick = () => { if (del.dataset.sure) remove(c); else { del.dataset.sure = '1'; del.textContent = T.sure; del.setAttribute('aria-label', T.eraseSure(c.name)); } };
    del.onblur = () => { delete del.dataset.sure; del.textContent = T.remove; };
    li.append(go, del); return li;
  }));
}
