import { expect, it } from 'vitest';
import html from '../index.html?raw';
import { EXAMPLES } from '../src/core/examples';
import { pick, TEXTS } from '../src/i18n';

it('elige idioma: lo guardado manda y, si no, el primero del navegador', () => {
  expect(pick(null, ['es-AR', 'en'])).toBe('es'); expect(pick(null, ['es'])).toBe('es');
  for (const l of [['ca', 'es'], ['en-US'], ['ja'], ['est'], []]) expect(pick(null, l)).toBe('en');
  expect(pick('en', ['es-ES'])).toBe('en'); expect(pick('es', ['en'])).toBe('es'); expect(pick('klingon', ['es'])).toBe('es');
});
const flat = (o: object, at = ''): [string, unknown][] => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' ? flat(v, `${at}${k}.`) : [[at + k, v] as [string, unknown]]);
it('los dos idiomas dicen lo mismo, sin huecos', () => {
  const es = flat(TEXTS.es), en = new Map(flat(TEXTS.en)); expect([...en.keys()].sort()).toEqual(es.map(([k]) => k).sort());
  for (const [k, v] of [...es, ...en]) { const s = typeof v === 'function' ? v('7', '8', '9') : v; expect(s, k).toBeTruthy(); expect(s, k).not.toMatch(/undefined|NaN/); }
  for (const [k, v] of en) if (k !== 'language') expect(typeof v === 'function' ? v('7', '8', '9') : v, k).not.toMatch(/[áéíóúñ¿¡]/i);
  for (const name in EXAMPLES) expect(TEXTS.en.examples[name]).toBeTruthy();
});
it('cada texto de la página existe en el diccionario', () => {
  const keys = [...html.matchAll(/data-(?:t|label)="([^"]+)"/g)].map(m => m[1]); expect(keys.length).toBeGreaterThan(40);
  for (const k of keys) expect(TEXTS.en, k).toHaveProperty(k); expect(html.replace('>Español<', '><')).not.toMatch(/[áéíóúñ¿¡]/i);
});
