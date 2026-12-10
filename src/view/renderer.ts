import { World, type WorldId, WORLDS } from '../core/worlds';
import type { Rig } from '../core/rig';
import { PALETTES, SKINS, type Palette, type RGB, type Skin } from './palettes';
import * as S from './shaders';

export interface Camera { x: number; y: number; scale: number; ax: number; ay: number } // el punto (x,y) del mundo cae en el píxel (ax,ay)
export interface Look { blink: number; sad: number; mouth: number; lookX: number; lookY: number; activity?: ArrayLike<number>; skin?: Skin; alpha?: number }
interface Target { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }

export class Renderer {
  private gl: WebGL2RenderingContext;
  private prog: Record<'back' | 'cap' | 'body' | 'down' | 'blur' | 'out' | 'copy', { p: WebGLProgram; u: Record<string, WebGLUniformLocation> }>;
  private scene!: Target; private herd!: Target; fade = 0; private near: Target[] = []; private far: Target[] = [];
  private capVao: WebGLVertexArrayObject; private capBuf: WebGLBuffer; private none: WebGLVertexArrayObject; private table: WebGLTexture;
  private caps = new Float32Array(10 * 4096); private count = 0;
  private float: boolean; private world: World = WORLDS.llano; palette: Palette = PALETTES.llano;
  width = 0; height = 0; density = 1; private time = 0;
  private segs = new Float32Array(S.MAX_CAPS * 4); private radii = new Float32Array(S.MAX_CAPS * 2); private pts = new Float32Array(S.MAX_POLY * 2);

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sin-webgl2');
    this.gl = gl; this.float = !!gl.getExtension('EXT_color_buffer_float');
    const make = (vs: string, fs: string) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'programa');
      const u: Record<string, WebGLUniformLocation> = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n)!; }
      return { p, u };
    };
    this.prog = { back: make(S.VERT_FULL, S.FRAG_BACK), cap: make(S.VERT_CAP, S.FRAG_CAP), body: make(S.VERT_BODY, S.FRAG_BODY),
      down: make(S.VERT_FULL, S.FRAG_DOWN), blur: make(S.VERT_FULL, S.FRAG_BLUR), out: make(S.VERT_FULL, S.FRAG_OUT), copy: make(S.VERT_FULL, S.FRAG_COPY) };
    this.none = gl.createVertexArray(); this.capVao = gl.createVertexArray(); this.capBuf = gl.createBuffer();
    gl.bindVertexArray(this.capVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.capBuf); gl.bufferData(gl.ARRAY_BUFFER, this.caps.byteLength, gl.DYNAMIC_DRAW);
    [[4, 0], [2, 16], [4, 24]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, at); gl.vertexAttribDivisor(i, 1); });
    this.table = gl.createTexture(); this.setWorld('llano');
  }

  setWorld(id: WorldId) {
    const { gl } = this, world = this.world = WORLDS[id]; this.palette = PALETTES[id];
    const data = Float32Array.from(world.table ?? [0, 0]);
    gl.bindTexture(gl.TEXTURE_2D, this.table); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, data.length, 1, 0, gl.RED, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  resize(w: number, h: number, density = this.density) {
    this.width = w; this.height = h; this.density = density;
    const W = Math.max(1, Math.round(w * density)), H = Math.max(1, Math.round(h * density));
    this.canvas.width = W; this.canvas.height = H;
    for (const t of [this.scene, this.herd, ...this.near, ...this.far]) if (t) { this.gl.deleteFramebuffer(t.fb); this.gl.deleteTexture(t.tex); }
    const pair = (k: number) => [0, 1].map(() => this.target(Math.ceil(W / k), Math.ceil(H / k)));
    this.scene = this.target(W, H); this.herd = this.target(Math.ceil(W / 2), Math.ceil(H / 2)); this.near = pair(4); this.far = pair(16);
  }
  private target(w: number, h: number): Target {
    const { gl } = this, tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, this.float ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  }
  private use(name: keyof Renderer['prog'], cam?: Camera) {
    const { gl, density: k } = this, { p, u } = this.prog[name]; gl.useProgram(p);
    if (cam) { gl.uniform2f(u.uRes, this.scene.w, this.scene.h); gl.uniform2f(u.uAnchor, cam.ax * k, cam.ay * k); gl.uniform3f(u.uCam, cam.x, cam.y, cam.scale * k); if (u.uT) gl.uniform1f(u.uT, this.time); }
    return u;
  }

  begin(cam: Camera, time: number, solid: boolean, lamp?: { x: number; height: number; color: RGB }) {
    const { gl, palette: c } = this; this.time = time % 3600;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fb); gl.viewport(0, 0, this.scene.w, this.scene.h); gl.disable(gl.BLEND); gl.bindVertexArray(this.none);
    const u = this.use('back', cam); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.table); gl.uniform1i(u.uTable, 0);
    gl.uniform1i(u.uWorld, c.index); gl.uniform1i(u.uSolid, +solid); gl.uniform1i(u.uHilly, +!!this.world.table);
    gl.uniform3fv(u.uTop, c.top); gl.uniform3fv(u.uMid, c.mid); gl.uniform3fv(u.uDeep, c.deep); gl.uniform3fv(u.uRim, c.rim); gl.uniform3fv(u.uSoil, c.soil);
    gl.uniform3f(u.uLamp, lamp?.x ?? 0, lamp?.height ?? 0, lamp ? 1 : 0); gl.uniform3fv(u.uLampColor, lamp?.color ?? [0, 0, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** Añade un segmento redondeado al lote; soft=1 lo difumina hacia el borde. */
  cap(ax: number, ay: number, bx: number, by: number, r: number, c: RGB, alpha: number, soft = 0) {
    if (this.count >= 4096) return;
    const o = this.count++ * 10, d = this.caps; d[o] = ax; d[o + 1] = ay; d[o + 2] = bx; d[o + 3] = by; d[o + 4] = r; d[o + 5] = soft; d[o + 6] = c[0]; d[o + 7] = c[1]; d[o + 8] = c[2]; d[o + 9] = alpha;
  }
  /** even: los tramos que se pisan no suman brillo (trazos del dibujo). */
  flush(cam: Camera, even = false) {
    if (!this.count) return;
    const { gl } = this; if (even) gl.blendEquation(gl.MAX); this.use('cap', cam); gl.bindVertexArray(this.capVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.capBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.caps, 0, this.count * 10); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count); this.count = 0; gl.blendEquation(gl.FUNC_ADD);
  }
  /** Los clones, como siluetas rellenas que se funden en una sola manada en vez de sumar líneas. */
  herdOf(rig: Rig, all: { x: ArrayLike<number>; y: ArrayLike<number>; alpha: number }[], cam: Camera, c: RGB) {
    if (!all.length) return;
    const { gl, herd } = this;
    for (const { x, y, alpha } of all) for (const { ids, closed } of rig.sk.chains) {
      const n = ids.length;
      if (closed) { // relleno: del centro a cada lado
        let cx = 0, cy = 0; for (const i of ids) { cx += x[i] / n; cy += y[i] / n; }
        for (let i = 0; i < n; i++) {
          const a = ids[i], b = ids[(i + 1) % n], mx = (x[a] + x[b]) / 2, my = (y[a] + y[b]) / 2, r = Math.hypot(x[a] - x[b], y[a] - y[b]) / 2;
          const L = Math.hypot(mx - cx, my - cy) || 1, k = Math.max(0, 1 - (r - 0.03) / L); this.cap(cx, cy, cx + (mx - cx) * k, cy + (my - cy) * k, r, c, alpha);
        }
      }
      for (let i = closed ? 0 : 1; i < n; i++) { const a = ids[i ? i - 1 : n - 1], b = ids[i]; this.cap(x[a], y[a], x[b], y[b], closed ? 0.05 : 0.045, c, alpha); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, herd.fb); gl.viewport(0, 0, herd.w, herd.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.flush(cam, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fb); gl.viewport(0, 0, this.scene.w, this.scene.h); gl.bindVertexArray(this.none);
    const u = this.use('copy'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, herd.tex); gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uStep, 1 / this.scene.w, 1 / this.scene.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  creature(rig: Rig, x: ArrayLike<number>, y: ArrayLike<number>, cam: Camera, look: Look) {
    const { gl, segs, radii, pts } = this, skin = look.skin ?? SKINS.menta; let caps = 0, np = 0, nl = 0; const loops: number[] = [];
    rig.sk.chains.forEach(({ ids, closed }) => {
      const n = ids.length;
      if (closed && nl < 3 && np + n * 3 <= S.MAX_POLY) { // contorno suavizado: dos puntos extra por lado
        const from = np;
        for (let i = 0; i < n; i++) {
          const [a, b, c, d] = [ids[(i + n - 1) % n], ids[i], ids[(i + 1) % n], ids[(i + 2) % n]];
          pts[np * 2] = x[b]; pts[np * 2 + 1] = y[b]; np++;
          for (const t of [1 / 3, 2 / 3]) { // Catmull-Rom
            const k0 = (-t + 2 * t * t - t * t * t) / 2, k1 = (2 - 5 * t * t + 3 * t * t * t) / 2, k2 = (t + 4 * t * t - 3 * t * t * t) / 2, k3 = (t * t * t - t * t) / 2;
            pts[np * 2] = x[a] * k0 + x[b] * k1 + x[c] * k2 + x[d] * k3; pts[np * 2 + 1] = y[a] * k0 + y[b] * k1 + y[c] * k2 + y[d] * k3; np++;
          }
        }
        loops.push(from, np - from); nl++; return;
      }
      for (let i = 1; i < n && caps < S.MAX_CAPS; i++, caps++) {
        segs.set([x[ids[i - 1]], y[ids[i - 1]], x[ids[i]], y[ids[i]]], caps * 4);
        const r = (k: number) => 0.068 - 0.026 * k / (n - 1) + (k === n - 1 ? 0.008 : 0); radii.set([r(i - 1), r(i)], caps * 2);
      }
    });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < rig.n; i++) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]); }
    const u = this.use('body', cam); gl.bindVertexArray(this.none); gl.uniform4f(u.uBox, x0 - 0.45, y0 - 0.45, x1 + 0.45, y1 + 0.45);
    gl.uniform4fv(u.uCap, segs); gl.uniform2fv(u.uCapR, radii); gl.uniform1i(u.uCaps, caps); gl.uniform2fv(u.uPoly, pts); gl.uniform1i(u.uLoops, nl);
    gl.uniform2iv(u.uLoop, Int32Array.from({ length: 6 }, (_, i) => loops[i] ?? 0));
    const joints = new Float32Array(S.MAX_JOINTS * 3);
    for (let j = 0; j < rig.J; j++) joints.set([x[rig.jm[j]], y[rig.jm[j]], look.activity ? Math.abs(look.activity[j]) : 0.35], j * 3);
    gl.uniform3fv(u.uJoint, joints); gl.uniform1i(u.uJoints, rig.J);
    const mid = (ids: number[]): [number, number, number] => {
      const cx = ids.reduce((s, i) => s + x[i], 0) / ids.length, cy = ids.reduce((s, i) => s + y[i], 0) / ids.length;
      return [cx, cy, ids.reduce((s, i) => s + Math.hypot(x[i] - cx, y[i] - cy), 0) / ids.length];
    };
    const trunk = rig.sk.chains.find(c => c.closed), heart = trunk ? mid(trunk.ids) : [0, 0, 0];
    const h = rig.headLoop >= 0 ? mid(rig.sk.chains[rig.headLoop].ids) : [x[rig.head], y[rig.head], 0];
    const er = h[2] ? Math.min(0.12, Math.max(0.055, h[2] * 0.42)) : 0.065;
    gl.uniform3f(u.uHeart, heart[0], heart[1], Math.min(0.55, heart[2] * 1.5)); gl.uniform3f(u.uEye, h[0] + h[2] * 0.22, h[1] - h[2] * 0.22, er);
    gl.uniform3f(u.uFace, look.blink, look.sad, look.mouth); gl.uniform4f(u.uLook, look.lookX, look.lookY, 0, 0);
    gl.uniform3fv(u.uFlesh, skin.flesh); gl.uniform3fv(u.uEdge, skin.edge); gl.uniform3fv(u.uWarm, skin.warm);
    if (trunk) { // giro del cuerpo respecto a como se dibujó, para que las manchas viajen con él
      const a = trunk.ids[0], b = trunk.ids[trunk.ids.length >> 1], turn = Math.atan2(y[b] - y[a], x[b] - x[a]) - Math.atan2(rig.y[b] - rig.y[a], rig.x[b] - rig.x[a]);
      gl.uniform4f(u.uTrunk, heart[0], heart[1], Math.cos(turn), Math.sin(turn));
    }
    gl.uniform1f(u.uSeed, rig.total * 37 % 50); gl.uniform1f(u.uAlpha, look.alpha ?? 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  end() {
    const { gl, scene, near, far } = this; gl.disable(gl.BLEND); gl.bindVertexArray(this.none);
    const pass = (src: Target, dst: Target, name: 'down' | 'blur', set: (u: Record<string, WebGLUniformLocation>) => void) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h); const u = this.use(name); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uStep, 1 / dst.w, 1 / dst.h); set(u); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const soften = (t: Target[]) => { pass(t[0], t[1], 'blur', u => gl.uniform2f(u.uDir, 1, 0)); pass(t[1], t[0], 'blur', u => gl.uniform2f(u.uDir, 0, 1)); };
    pass(scene, near[0], 'down', u => gl.uniform1f(u.uCut, 0.5)); soften(near);
    pass(near[0], far[0], 'down', u => gl.uniform1f(u.uCut, -1)); soften(far);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, scene.w, scene.h); const u = this.use('out');
    [scene, near[0], far[0]].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); });
    gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uNear, 1); gl.uniform1i(u.uFar, 2); gl.uniform2f(u.uRes, scene.w, scene.h); gl.uniform1f(u.uT, this.time); gl.uniform1f(u.uFade, this.fade); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
