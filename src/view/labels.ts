import { T } from '../i18n';
import type { Sim } from '../core/sim';
import type { Camera } from './renderer';
import { metres, type Label } from './stage';

interface Scene { camera(w: number, h: number): Camera; inset: { right: number }; lead: Sim | null }

/** Rótulos sobre la escena: metros, récord y nombres. */
export function drawLabels(pen: CanvasRenderingContext2D, labels: Label[], stage: Scene, width: number, height: number) {
  const cam = stage.camera(width, height); pen.textAlign = 'center'; const board = Math.min(215, height * 0.36); // hasta dónde baja el marcador, arriba a la izquierda
  for (const l of labels) {
    let x = (l.x - cam.x) * cam.scale + cam.ax; const y = (l.y - cam.y) * cam.scale + cam.ay;
    if (l.pin && stage.lead) { // el rival no se pierde de vista: si se sale, su nombre se queda en el borde
      const edge = width - stage.inset.right, away = metres(Math.abs(l.x - stage.lead.center()[0]));
      if (x > edge - 20) { pen.textAlign = 'right'; x = edge - 16; l.text = T.awayRight(l.text, away); } else if (x < 20) { pen.textAlign = 'left'; x = 16; l.text = T.awayLeft(l.text, away); } else pen.textAlign = 'center';
    } else pen.textAlign = 'center';
    if (x < -80 || x > width + 80) continue;
    pen.fillStyle = pen.strokeStyle = l.color; pen.font = `600 ${l.size}px "Fredoka Variable", sans-serif`;
    if (l.tick) { pen.fillRect(x - 1, y + 6, 2, l.tick); if (l.text) pen.fillText(l.text, x, y + 36); }
    else if (l.pole) { const top = y - l.pole * cam.scale; pen.setLineDash([3, 8]); pen.lineWidth = 3; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x, top); pen.stroke(); pen.setLineDash([]); const half = pen.measureText(l.text).width / 2 + 8, edge = width - stage.inset.right; if (x > 0 && x < edge && (x > 280 || top - 10 > board)) pen.fillText(l.text, Math.max(half, Math.min(edge - half, x)), top - 10); } // entero o nada: que no se corte en el borde ni pise el marcador
    else { const low = Math.max(y, x < 280 ? board : 24); pen.lineWidth = 5; pen.lineJoin = 'round'; pen.strokeStyle = '#04141bb0'; pen.strokeText(l.text, x, low); pen.fillText(l.text, x, low); } // que no se meta bajo el marcador
  }
}
