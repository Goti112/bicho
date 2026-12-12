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
