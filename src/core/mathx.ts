// Funciones propias: las de Math pueden variar entre navegadores y una carrera debe dar siempre lo mismo.
export const PI = 3.141592653589793;
const TAU = 6.283185307179586, HALF = 1.5707963267948966;

export function wrap(a: number): number {
  return a - TAU * Math.floor((a + PI) / TAU);
}
export function sin(x: number): number {
  x = wrap(x);
  if (x > HALF) x = PI - x; else if (x < -HALF) x = -PI - x;
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
}
export const cos = (x: number): number => sin(x + HALF);

export function atan2(y: number, x: number): number {
  const ax = Math.abs(x), ay = Math.abs(y), hi = ax > ay ? ax : ay;
  if (hi === 0) return 0;
  const t = (ax > ay ? ay : ax) / hi, q = t * t;
  let r = t * (0.99997726 + q * (-0.33262347 + q * (0.19354346 + q * (-0.11643287 + q * (0.05265332 - q * 0.01172120)))));
  if (ay > ax) r = HALF - r;
  if (x < 0) r = PI - r;
  return y < 0 ? -r : r;
}
/** Sigmoide tipo tanh (racional): suave, impar y exactamente ±1 a partir de ±3. */
export function tanh(x: number): number {
  if (x >= 3) return 1;
  if (x <= -3) return -1;
  const q = x * x;
  return x * (27 + q) / (27 + 9 * q);
}
