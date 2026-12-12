import { expect, it } from 'vitest';
import { mp4 } from '../src/ui/mp4';

it('las cajas del MP4 encajan y el índice apunta a los datos', () => {
  const samples = Array.from({ length: 130 }, (_, i) => ({ data: new Uint8Array(5 + i % 7).fill(i), key: i % 60 === 0 })), file = mp4(samples, new Uint8Array([1, 2, 3]), 720, 1280, 60), d = new DataView(file.buffer);
  const name = (at: number) => String.fromCharCode(...file.slice(at + 4, at + 8)), found: Record<string, number> = {};
  const walk = (from: number, to: number) => { let at = from; while (at < to) { const size = d.getUint32(at), t = name(at); found[t] = at; expect(size).toBeGreaterThanOrEqual(8); expect(at + size).toBeLessThanOrEqual(to); if (['moov', 'trak', 'mdia', 'minf', 'dinf', 'stbl'].includes(t)) walk(at + 8, at + size); at += size; } expect(at).toBe(to); };
  walk(0, file.length); expect(found.moov).toBeLessThan(found.mdat);
  const start = d.getUint32(found.stco + 16); expect(start).toBe(found.mdat + 8); expect([...file.slice(start, start + 5)]).toEqual([0, 0, 0, 0, 0]); expect(file[start + 5]).toBe(1);
  expect(d.getUint32(found.stsz + 16)).toBe(130); expect([0, 1, 2].map(i => d.getUint32(found.stss + 16 + i * 4))).toEqual([1, 61, 121]); expect(d.getUint32(found.mvhd + 24) / d.getUint32(found.mvhd + 20)).toBeCloseTo(130 / 60);
});
it('sin ficha de H.264 lo etiqueta como VP9', () => { const text = new TextDecoder('latin1').decode(mp4([{ data: new Uint8Array(4), key: true }], null, 720, 1280, 60)); expect(text).toContain('vp09'); expect(text).toContain('vpcC'); expect(text).not.toContain('avcC'); });

it('con sonido, cada trozo de imagen y de audio está donde dice el índice', () => {
  const samples = Array.from({ length: 150 }, (_, i) => ({ data: new Uint8Array(4 + i % 5).fill(1), key: i % 60 === 0 })), packets = Array.from({ length: 125 }, (_, i) => new Uint8Array(2 + i % 3).fill(2));
  const card = new Uint8Array([...new TextEncoder().encode('OpusHead'), 1, 1, 0x38, 1, 0x80, 0xbb, 0, 0, 0, 0, 0]), file = mp4(samples, new Uint8Array([1, 2, 3]), 720, 1280, 60, { packets, kind: 'opus', card, rate: 48000, frame: 960, skip: 312 });
  const d = new DataView(file.buffer), text = new TextDecoder('latin1').decode(file), all = (t: string) => { const r: number[] = []; for (let i = text.indexOf(t); i >= 0; i = text.indexOf(t, i + 1)) r.push(i); return r; };
  const list = (at: number, skip: number) => Array.from({ length: d.getUint32(at + 4 + skip) }, (_, i) => d.getUint32(at + 8 + skip + i * 4)), stco = all('stco').map(i => list(i, 4)), stsz = all('stsz').map(i => list(i, 8)), per = [60, 50];
  expect(stco.map(s => s.length)).toEqual([3, 3]); let bytes = 0;
  stco.forEach((at, k) => at.forEach((from, c) => { const size = stsz[k].slice(c * per[k], (c + 1) * per[k]).reduce((a, b) => a + b, 0); bytes += size; expect(file.slice(from, from + size).every(v => v === k + 1)).toBe(true); }));
  expect(bytes).toBe(d.getUint32(all('mdat')[0] - 4) - 8); const o = all('dOps')[0]; expect([d.getUint16(o + 6), d.getUint32(o + 8)]).toEqual([312, 48000]);
});
