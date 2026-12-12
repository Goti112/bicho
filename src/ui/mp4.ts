/** Un MP4 mínimo: una pista de vídeo (H.264, o VP9 si no hay ficha avcC) a ritmo constante, con el índice delante para que se abra al momento. */
export interface Sample { data: Uint8Array; key: boolean }
const enc = new TextEncoder();
const join = (parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const u32 = (...v: number[]) => { const b = new Uint8Array(v.length * 4), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return b; };
const u16 = (...v: number[]) => { const b = new Uint8Array(v.length * 2), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return b; };
const box = (type: string, ...parts: Uint8Array[]) => { const body = join(parts); return join([u32(body.length + 8), enc.encode(type), body]); };
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

export function mp4(samples: Sample[], avcC: Uint8Array | null, width: number, height: number, fps: number): Uint8Array<ArrayBuffer> {
  const n = samples.length, STEP = 1000, scale = fps * STEP, long = n * STEP, zero = new Uint8Array(6);
  // VP9: versión 1, perfil 0, nivel 4.0, 8 bits 4:2:0, color BT.709
  const card = avcC ? box('avcC', avcC) : box('vpcC', u32(0x1000000), new Uint8Array([0, 40, 0x82, 1, 1, 1, 0, 0]));
  const avc1 = box(avcC ? 'avc1' : 'vp09', zero, u16(1), new Uint8Array(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), card);
  const keys = samples.flatMap((s, i) => s.key ? [i + 1] : []);
  const ftyp = box('ftyp', enc.encode('isom'), u32(512), enc.encode('isomiso2avc1mp41'));
  const moov = (offset: number) => box('moov',
    box('mvhd', u32(0, 0, 0, scale, long, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(2)),
    box('trak', box('tkhd', u32(3, 0, 0, 1, 0, long, 0, 0), u16(0, 0, 0, 0), MATRIX, u32(width << 16, height << 16)),
      box('mdia', box('mdhd', u32(0, 0, 0, scale, long), u16(0x55c4, 0)), box('hdlr', u32(0, 0), enc.encode('vide'), new Uint8Array(12), enc.encode('Bicho\0')),
        box('minf', box('vmhd', u32(1, 0, 0)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl', box('stsd', u32(0, 1), avc1), box('stts', u32(0, 1, n, STEP)), box('stss', u32(0, keys.length, ...keys)), box('stsc', u32(0, 1, 1, n, 1)),
            box('stsz', u32(0, 0, n, ...samples.map(s => s.data.length))), box('stco', u32(0, 1, offset)))))));
  const head = ftyp.length + moov(0).length + 8, body = join(samples.map(s => s.data));
  return join([ftyp, moov(head), u32(body.length + 8), enc.encode('mdat'), body]) as Uint8Array<ArrayBuffer>;
}
