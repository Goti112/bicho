/** Un MP4 mínimo: vídeo (H.264, o VP9 si no hay ficha avcC) a ritmo constante y, si hay, sonido. El índice va delante para que se abra al momento. */
export interface Sample { data: Uint8Array; key: boolean }
/** `card` es la descripción que da el codificador; `frame`, las muestras de cada paquete; `skip`, las de relleno del principio. */
export interface Audio { packets: Uint8Array[]; kind: 'aac' | 'opus'; card: Uint8Array; rate: number; frame: number; skip: number }
const enc = new TextEncoder();
const join = (parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const u32 = (...v: number[]) => { const b = new Uint8Array(v.length * 4), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return b; };
const u16 = (...v: number[]) => { const b = new Uint8Array(v.length * 2), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return b; };
const box = (type: string, ...parts: Uint8Array[]) => { const body = join(parts); return join([u32(body.length + 8), enc.encode(type), body]); };
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** Ficha del sonido: esds para AAC, dOps para Opus (los mismos datos que da el navegador, pero con los bytes al revés). */
function voice(a: Audio): Uint8Array {
  const tag = (id: number, ...p: Uint8Array[]) => { const b = join(p); return join([new Uint8Array([id, b.length]), b]); }, c = a.card, le = new DataView(c.buffer, c.byteOffset, c.byteLength);
  const card = a.kind === 'aac'
    ? box('esds', u32(0), tag(3, new Uint8Array([0, 2, 0]), tag(4, new Uint8Array([0x40, 0x15, 0, 0, 0]), u32(128000, 96000), tag(5, c)), tag(6, new Uint8Array([2]))))
    : box('dOps', new Uint8Array([0, c[9]]), u16(le.getUint16(10, true)), u32(le.getUint32(12, true)), u16(le.getUint16(16, true)), new Uint8Array([0]));
  return box(a.kind === 'aac' ? 'mp4a' : 'Opus', new Uint8Array(6), u16(1), new Uint8Array(8), u16(1, 16, 0, 0), u32(a.rate * 65536), card);
}
/** Reparte los paquetes en trozos de un segundo más o menos, para que imagen y sonido vayan mezclados en el archivo. */
const slices = (data: Uint8Array[], per: number) => Array.from({ length: Math.ceil(data.length / per) }, (_, i) => join(data.slice(i * per, (i + 1) * per)));

export function mp4(samples: Sample[], avcC: Uint8Array | null, width: number, height: number, fps: number, audio: Audio | null = null): Uint8Array<ArrayBuffer> {
  const n = samples.length, STEP = 1000, scale = fps * STEP, long = n * STEP, zero = new Uint8Array(6);
  // VP9: versión 1, perfil 0, nivel 4.0, 8 bits 4:2:0, color BT.709
  const card = avcC ? box('avcC', avcC) : box('vpcC', u32(0x1000000), new Uint8Array([0, 40, 0x82, 1, 1, 1, 0, 0]));
  const avc1 = box(avcC ? 'avc1' : 'vp09', zero, u16(1), new Uint8Array(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), card);
  const keys = samples.flatMap((s, i) => s.key ? [i + 1] : []);
  const ftyp = box('ftyp', enc.encode('isom'), u32(512), enc.encode('isomiso2avc1mp41'));
  const table = (card: Uint8Array, data: Uint8Array[], per: number, step: number, at: number[], sync: Uint8Array[]) => {
    const rest = data.length % per, runs = data.length < per ? [1, data.length, 1] : rest ? [1, per, 1, at.length, rest, 1] : [1, per, 1];
    return box('stbl', box('stsd', u32(0, 1), card), box('stts', u32(0, 1, data.length, step)), ...sync, box('stsc', u32(0, runs.length / 3, ...runs)), box('stsz', u32(0, 0, data.length, ...data.map(d => d.length))), box('stco', u32(0, at.length, ...at)));
  };
  const track = (id: number, size: number[], length: number, edit: Uint8Array[], rate: number, ticks: number, kind: string, head: Uint8Array, stbl: Uint8Array) =>
    box('trak', box('tkhd', u32(3, 0, 0, id, 0, length, 0, 0), u16(0, 0, kind === 'soun' ? 0x100 : 0, 0), MATRIX, u32(...size)), ...edit,
      box('mdia', box('mdhd', u32(0, 0, 0, rate, ticks), u16(0x55c4, 0)), box('hdlr', u32(0, 0), enc.encode(kind), new Uint8Array(12), enc.encode('Bicho\0')),
        box('minf', head, box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))), stbl)));
  const film = samples.map(s => s.data), beat = audio ? Math.round(audio.rate / audio.frame) : 1, pictures = slices(film, fps), sounds = audio ? slices(audio.packets, beat) : [];
  const order = Array.from({ length: Math.max(pictures.length, sounds.length) }, (_, i) => [pictures[i], sounds[i]]);
  const moov = (offset: number) => {
    const at: number[][] = [[], []]; for (const pair of order) pair.forEach((p, i) => { if (p) { at[i].push(offset); offset += p.length; } });
    const tracks = [track(1, [width << 16, height << 16], long, [], scale, long, 'vide', box('vmhd', u32(1, 0, 0)), table(avc1, film, fps, STEP, at[0], [box('stss', u32(0, keys.length, ...keys))]))];
    if (audio) {
      const ticks = audio.packets.length * audio.frame, length = Math.min(long, Math.floor((ticks - audio.skip) * scale / audio.rate));
      tracks.push(track(2, [0, 0], length, [box('edts', box('elst', u32(0, 1, length, audio.skip, 0x10000)))], audio.rate, ticks, 'soun', box('smhd', u32(0, 0)), table(voice(audio), audio.packets, beat, audio.frame, at[1], [])));
    }
    return box('moov', box('mvhd', u32(0, 0, 0, scale, long, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(tracks.length + 1)), ...tracks);
  };
  const head = ftyp.length + moov(0).length + 8, body = join(order.flat().filter(Boolean));
  return join([ftyp, moov(head), u32(body.length + 8), enc.encode('mdat'), body]) as Uint8Array<ArrayBuffer>;
}
