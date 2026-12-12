import type { Duo, Run } from '../../core/evolve';
import type { Rig } from '../../core/rig';
import type { World } from '../../core/worlds';

interface Exports { memory: WebAssembly.Memory; at(i: number): number; run(...a: number[]): void }

/** Dos bichos del mismo cuerpo a la vez, con instrucciones SIMD. Mismo resultado que Sim, bit a bit. */
export class Pair implements Duo {
  private readonly genes: Float64Array; private readonly out: Float64Array; private readonly args: number[];
  private constructor(private readonly wasm: Exports, private readonly rig: Rig, world: World) {
    const m = wasm.memory.buffer, ints = (i: number, v: ArrayLike<number>) => new Int32Array(m, wasm.at(i), v.length).set(v), nums = (i: number, v: ArrayLike<number>) => new Float64Array(m, wasm.at(i), v.length).set(v);
    [rig.ca, rig.cb].forEach((v, i) => ints(i, v)); nums(2, rig.cl); [rig.ja, rig.jm, rig.jb].forEach((v, i) => ints(3 + i, v)); nums(6, rig.jr); ints(7, rig.noble); [rig.mass, rig.w, rig.x, rig.y].forEach((v, i) => nums(8 + i, v)); if (world.table) nums(12, world.table);
    this.genes = new Float64Array(m, wasm.at(13), rig.genes * 2); this.out = new Float64Array(m, wasm.at(14), 12); const H = 1 / 60 / 4;
    this.args = [rig.n, rig.ca.length, rig.J, rig.noble.length, rig.genes, rig.tilt[0], rig.tilt[1], rig.tilt[2], rig.total, rig.restCom, 0.42 * rig.total * 9.8 * Math.max(0.4, rig.height) * H * H, world.gravity, world.grip, world.table ? 0 : 1, rig.flat ? 1 : 0];
  }
  /** null si el navegador no puede o el cuerpo no cabe: entonces se corre con Sim, que da lo mismo. */
  static async make(code: BufferSource, rig: Rig, world: World): Promise<Pair | null> {
    if (rig.n > 40 || rig.ca.length > 256 || rig.genes > 512 || rig.J > 16 || (world.table && world.table.length !== 3801)) return null;
    try { const { instance } = await WebAssembly.instantiate(code, { env: { abort() { throw new Error('wasm'); } } }); return new Pair(instance.exports as unknown as Exports, rig, world); } catch { return null; }
  }
  run(a: Float32Array, b: Float32Array, steps: number): [Run, Run] {
    for (let i = 0; i < this.rig.genes; i++) { this.genes[i * 2] = a[i]; this.genes[i * 2 + 1] = b[i]; }
    this.wasm.run(steps, ...this.args); const o = this.out, read = (k: number): Run => ({ x: o[k], posture: o[k + 1], lean: o[k + 2], effort: o[k + 3], frame: o[k + 4], fallen: o[k + 5] === 1 }); return [read(0), read(6)];
  }
}
