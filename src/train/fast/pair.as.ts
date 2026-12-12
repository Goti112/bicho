// La misma física que core/sim.ts, con dos bichos del mismo cuerpo a la vez (un carril f64 para cada uno).
// Cada operación va en el mismo orden que allí: el resultado tiene que salir idéntico bit a bit. AssemblyScript, no TypeScript.
const NODES = 40, JOINTS = 16, BARS = 256, INPUTS = 26, HIDDEN = 10, GENES = 512, TABLE = 3801;
const ia = memory.data(BARS * 4), ib = memory.data(BARS * 4), len = memory.data(BARS * 8);
const ja = memory.data(JOINTS * 4), jm = memory.data(JOINTS * 4), jb = memory.data(JOINTS * 4), rest = memory.data(JOINTS * 8), noble = memory.data(NODES * 4);
const mass = memory.data(NODES * 8), inv = memory.data(NODES * 8), sx = memory.data(NODES * 8), sy = memory.data(NODES * 8), table = memory.data(TABLE * 8), out = memory.data(12 * 8);
const X = memory.data(NODES * 16, 16), Y = memory.data(NODES * 16, 16), PX = memory.data(NODES * 16, 16), PY = memory.data(NODES * 16, 16), TOUCH = memory.data(NODES * 16, 16);
const input = memory.data(INPUTS * 16, 16), hidden = memory.data(HIDDEN * 16, 16), output = memory.data(JOINTS * 16, 16), target = memory.data(JOINTS * 16, 16), angle = memory.data(JOINTS * 16, 16), genes = memory.data(GENES * 16, 16);
/** Direcciones de cada tabla, en el orden que espera pair.ts. */
export function at(i: i32): usize {
  switch (i) { case 0: return ia; case 1: return ib; case 2: return len; case 3: return ja; case 4: return jm; case 5: return jb; case 6: return rest; case 7: return noble; case 8: return mass; case 9: return inv; case 10: return sx; case 11: return sy; case 12: return table; case 13: return genes; default: return out; }
}
const PI: f64 = 3.141592653589793, TAU: f64 = 6.283185307179586, HALF: f64 = 1.5707963267948966, DT: f64 = 1.0 / 60.0, H: f64 = DT / 4.0, MAX_V: f64 = 14.0 * H;
// @ts-ignore
@inline function s(v: f64): v128 { return f64x2.splat(v); }
// @ts-ignore
@inline function get(p: usize, i: i32): v128 { return v128.load(p + (<usize>i << 4)); }
// @ts-ignore
@inline function put(p: usize, i: i32, v: v128): void { v128.store(p + (<usize>i << 4), v); }
// @ts-ignore
@inline function num(p: usize, i: i32): v128 { return v128.load64_splat(p + (<usize>i << 3)); }
// @ts-ignore
@inline function int(p: usize, i: i32): i32 { return load<i32>(p + (<usize>i << 2)); }
// @ts-ignore
@inline function add(a: v128, b: v128): v128 { return f64x2.add(a, b); }
// @ts-ignore
@inline function sub(a: v128, b: v128): v128 { return f64x2.sub(a, b); }
// @ts-ignore
@inline function mul(a: v128, b: v128): v128 { return f64x2.mul(a, b); }
// @ts-ignore
@inline function div(a: v128, b: v128): v128 { return f64x2.div(a, b); }
// @ts-ignore
@inline function pick(mask: v128, yes: v128, no: v128): v128 { return v128.bitselect(yes, no, mask); }
// @ts-ignore
@inline function wrap(a: v128): v128 { return sub(a, mul(s(TAU), f64x2.floor(div(add(a, s(PI)), s(TAU))))); }
function sin(v: v128): v128 {
  let x = wrap(v); x = pick(f64x2.gt(x, s(HALF)), sub(s(PI), x), pick(f64x2.lt(x, s(-HALF)), sub(s(-PI), x), x));
  const q = mul(x, x);
  return mul(x, add(s(1), mul(q, add(s(-1.0 / 6.0), mul(q, add(s(1.0 / 120.0), mul(q, add(s(-1.0 / 5040.0), div(q, s(362880))))))))));
}
// @ts-ignore
@inline function cos(x: v128): v128 { return sin(add(x, s(HALF))); }
// @ts-ignore
@inline function atan2(y: v128, x: v128): v128 {
  const ax = f64x2.abs(x), ay = f64x2.abs(y), wide = f64x2.gt(ax, ay), hi = pick(wide, ax, ay), t = div(pick(wide, ay, ax), hi), q = mul(t, t);
  let r = mul(t, add(s(0.99997726), mul(q, add(s(-0.33262347), mul(q, add(s(0.19354346), mul(q, add(s(-0.11643287), mul(q, sub(s(0.05265332), mul(q, s(0.01172120))))))))))));
  r = pick(f64x2.gt(ay, ax), sub(s(HALF), r), r); r = pick(f64x2.lt(x, s(0)), sub(s(PI), r), r); r = pick(f64x2.lt(y, s(0)), f64x2.neg(r), r);
  return pick(f64x2.eq(hi, s(0)), s(0), r);
}
// @ts-ignore
@inline function tanh(x: v128): v128 {
  const q = mul(x, x), r = div(mul(x, add(s(27), q)), add(s(27), mul(s(9), q)));
  return pick(f64x2.ge(x, s(3)), s(1), pick(f64x2.le(x, s(-3)), s(-1), r));
}
function ground1(x: f64): f64 {
  const u = Math.max(0, Math.min(<f64>(TABLE - 2), (x + 30.0) / 0.05)), i = <i32>Math.floor(u), a = load<f64>(table + (<usize>i << 3)), b = load<f64>(table + (<usize>i << 3), 8);
  return a + (b - a) * (u - <f64>i);
}
function slope1(x: f64): f64 {
  const i = <i32>Math.max(0, Math.min(<f64>(TABLE - 2), Math.floor((x + 30.0) / 0.05)));
  return (load<f64>(table + (<usize>i << 3), 8) - load<f64>(table + (<usize>i << 3))) / 0.05;
}
// @ts-ignore
@inline function ground(x: v128): v128 { return f64x2.replace_lane(s(ground1(f64x2.extract_lane(x, 0))), 1, ground1(f64x2.extract_lane(x, 1))); }
// @ts-ignore
@inline function slope(x: v128): v128 { return f64x2.replace_lane(s(slope1(f64x2.extract_lane(x, 0))), 1, slope1(f64x2.extract_lane(x, 1))); }

let phase: v128 = i64x2.splat(0), tilt: v128 = i64x2.splat(0), cx: v128 = i64x2.splat(0), cy: v128 = i64x2.splat(0);
function center(n: i32, total: f64): void {
  let a = s(0), b = s(0); for (let i = 0; i < n; i++) { a = add(a, mul(get(X, i), num(mass, i))); b = add(b, mul(get(Y, i), num(mass, i))); }
  cx = div(a, s(total)); cy = div(b, s(total));
}
function think(n: i32, J: i32, count: i32, t0: i32, t1: i32, lean0: f64, flat: bool): void {
  const IN = 10 + J; phase = add(phase, mul(s(DT * 4 * PI), add(s(1.6), tanh(get(genes, count - 1)))));
  const p = phase, t = wrap(sub(atan2(sub(get(Y, t1), get(Y, t0)), sub(get(X, t1), get(X, t0))), s(lean0)));
  let back = s(0), front = s(0); for (let i = 0; i < n; i++) { const on = f64x2.gt(get(TOUCH, i), s(0)), behind = f64x2.lt(get(X, i), cx); back = pick(v128.and(on, behind), s(1), back); front = pick(v128.andnot(on, behind), s(1), front); }
  put(input, 0, sin(p)); put(input, 1, cos(p)); put(input, 2, sin(mul(s(2), p))); put(input, 3, cos(mul(s(2), p)));
  put(input, 4, t); put(input, 5, mul(wrap(sub(t, tilt)), s(6))); tilt = t; put(input, 6, back); put(input, 7, front);
  put(input, 8, flat ? s(0) : slope(cx)); put(input, 9, flat ? s(0) : slope(add(cx, s(0.8)))); for (let j = 0; j < J; j++) put(input, 10 + j, get(angle, j));
  let k = 0;
  for (let h = 0; h < HIDDEN; h++) { let a = s(0); for (let i = 0; i < IN; i++) a = add(a, mul(get(input, i), get(genes, k++))); put(hidden, h, tanh(add(a, get(genes, k++)))); }
  for (let j = 0; j < J; j++) { let a = s(0); for (let h = 0; h < HIDDEN; h++) a = add(a, mul(get(hidden, h), get(genes, k++))); put(output, j, tanh(add(a, get(genes, k++)))); }
}

export function run(steps: i32, n: i32, bars: i32, J: i32, nobles: i32, count: i32, t0: i32, t1: i32, lean0: f64, total: f64, restCom: f64, power: f64, gravity: f64, grip: f64, flatWorld: bool, flatBody: bool): void {
  for (let i = 0; i < n; i++) { const a = num(sx, i), b = num(sy, i); put(X, i, a); put(PX, i, a); put(Y, i, b); put(PY, i, b); put(TOUCH, i, s(0)); }
  for (let j = 0; j < J; j++) { put(target, j, s(0)); put(angle, j, s(0)); put(output, j, s(0)); }
  phase = s(0); tilt = s(0); const fall = s(gravity * H * H), limit = s(MAX_V * MAX_V);
  let effort = s(0), posture = s(0), lean = s(0), drag0 = 0, drag1 = 0, done = 0;
  for (let frame = 0; frame < steps; frame++) {
    if (frame % 2 == 0) { center(n, total); think(n, J, count, t0, t1, lean0, flatWorld); }
    for (let j = 0; j < J; j++) { const was = get(target, j), d = mul(sub(mul(get(output, j), s(0.95)), was), s(0.22)); put(target, j, add(was, d)); effort = add(effort, f64x2.abs(d)); }
    for (let i = 0; i < n; i++) put(TOUCH, i, s(0));
    for (let sub4 = 0; sub4 < 4; sub4++) {
      for (let i = 0; i < n; i++) {
        const x = get(X, i), y = get(Y, i); let vx = mul(sub(x, get(PX, i)), s(0.9992)), vy = mul(sub(y, get(PY, i)), s(0.9992)); const v = add(mul(vx, vx), mul(vy, vy)), fast = f64x2.gt(v, limit);
        if (v128.any_true(fast)) { const k = div(s(MAX_V), f64x2.sqrt(v)); vx = pick(fast, mul(vx, k), vx); vy = pick(fast, mul(vy, k), vy); }
        put(PX, i, x); put(PY, i, y); put(X, i, add(x, vx)); put(Y, i, add(y, add(vy, fall)));
      }
      for (let j = 0; j < J; j++) {
        const a = int(ja, j), m = int(jm, j), b = int(jb, j), mx = get(X, m), my = get(Y, m), ax = sub(get(X, a), mx), ay = sub(get(Y, a), my), bx = sub(get(X, b), mx), by = sub(get(Y, b), my);
        const la = add(add(mul(ax, ax), mul(ay, ay)), s(1e-4)), lb = add(add(mul(bx, bx), mul(by, by)), s(1e-4)), wa = num(inv, a), wb = num(inv, b), wm = num(inv, m);
        const th = wrap(sub(atan2(sub(mul(ax, by), mul(ay, bx)), add(mul(ax, bx), mul(ay, by))), num(rest, j))); put(angle, j, th);
        const gax = div(ay, la), gay = div(f64x2.neg(ax), la), gbx = div(f64x2.neg(by), lb), gby = div(bx, lb), gmx = sub(f64x2.neg(gax), gbx), gmy = sub(f64x2.neg(gay), gby);
        const W = add(add(mul(wa, add(mul(gax, gax), mul(gay, gay))), mul(wb, add(mul(gbx, gbx), mul(gby, gby)))), mul(wm, add(mul(gmx, gmx), mul(gmy, gmy))));
        const cap = pick(f64x2.gt(f64x2.abs(th), s(1.5)), s(power * 6), s(power)); let l = div(mul(f64x2.neg(sub(th, get(target, j))), s(0.35)), W);
        l = pick(f64x2.gt(l, cap), cap, pick(f64x2.lt(l, f64x2.neg(cap)), f64x2.neg(cap), l)); const pa = mul(wa, l), pb = mul(wb, l), pm = mul(wm, l);
        put(X, a, add(get(X, a), mul(pa, gax))); put(Y, a, add(get(Y, a), mul(pa, gay))); put(X, b, add(get(X, b), mul(pb, gbx))); put(Y, b, add(get(Y, b), mul(pb, gby)));
        put(X, m, add(get(X, m), mul(pm, gmx))); put(Y, m, add(get(Y, m), mul(pm, gmy)));
      }
      for (let k = 0; k < bars; k++) {
        const i = int(ia, k), j = int(ib, k), xi = get(X, i), yi = get(Y, i), xj = get(X, j), yj = get(Y, j), wi = num(inv, i), wj = num(inv, j), dx = sub(xj, xi), dy = sub(yj, yi);
        let d = f64x2.sqrt(add(mul(dx, dx), mul(dy, dy))); d = pick(f64x2.gt(d, s(0)), d, s(1e-9));
        const f = div(div(sub(d, num(len, k)), d), add(wi, wj)), fx = mul(dx, f), fy = mul(dy, f);
        put(X, i, add(xi, mul(fx, wi))); put(Y, i, add(yi, mul(fy, wi))); put(X, j, sub(xj, mul(fx, wj))); put(Y, j, sub(yj, mul(fy, wj)));
      }
      for (let i = 0; i < n; i++) {
        const x = get(X, i), y = get(Y, i), gy = flatWorld ? s(0) : ground(x), hit = v128.not(f64x2.le(y, gy)); if (!v128.any_true(hit)) continue;
        const m = flatWorld ? s(0) : slope(x), k = div(s(1), f64x2.sqrt(add(s(1), mul(m, m)))), depth = mul(sub(y, gy), k);
        const nx = add(x, mul(mul(depth, m), k)), ny = sub(y, mul(depth, k)), slip = add(mul(sub(nx, get(PX, i)), k), mul(mul(sub(ny, get(PY, i)), m), k)), max = mul(s(grip), depth);
        const back = pick(f64x2.gt(slip, max), max, pick(f64x2.lt(slip, f64x2.neg(max)), f64x2.neg(max), slip));
        put(X, i, pick(hit, sub(nx, mul(back, k)), x)); put(Y, i, pick(hit, sub(ny, mul(mul(back, m), k)), y)); put(TOUCH, i, pick(hit, s(1), get(TOUCH, i)));
      }
    }
    let low = s(0); for (let i = 0; i < nobles; i++) low = v128.or(low, get(TOUCH, int(noble, i)));
    if (f64x2.extract_lane(low, 0) != 0) drag0++; if (f64x2.extract_lane(low, 1) != 0) drag1++;
    lean = add(lean, f64x2.abs(tilt));
    if (!flatBody) { center(n, total); const h = div(sub(flatWorld ? s(0) : ground(cx), cy), s(restCom)); posture = add(posture, pick(f64x2.gt(h, s(1)), s(1), pick(f64x2.lt(h, s(0)), s(0), h))); }
    // cada carril se apunta en cuanto cae o llega al final; el otro sigue
    const end = frame == steps - 1, stop0 = !(done & 1) && (drag0 > 25 || end), stop1 = !(done & 2) && (drag1 > 25 || end);
    if (stop0 || stop1) {
      center(n, total);
      if (stop0) { done |= 1; store<f64>(out, f64x2.extract_lane(cx, 0)); store<f64>(out, f64x2.extract_lane(posture, 0), 8); store<f64>(out, f64x2.extract_lane(lean, 0), 16); store<f64>(out, f64x2.extract_lane(effort, 0), 24); store<f64>(out, <f64>(frame + 1), 32); store<f64>(out, drag0 > 25 ? 1 : 0, 40); }
      if (stop1) { done |= 2; store<f64>(out, f64x2.extract_lane(cx, 1), 48); store<f64>(out, f64x2.extract_lane(posture, 1), 56); store<f64>(out, f64x2.extract_lane(lean, 1), 64); store<f64>(out, f64x2.extract_lane(effort, 1), 72); store<f64>(out, <f64>(frame + 1), 80); store<f64>(out, drag1 > 25 ? 1 : 0, 88); }
      if (done == 3) return;
    }
  }
}
