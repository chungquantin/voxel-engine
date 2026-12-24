/** Small matrix kit. Matrices are 16 numbers, column by column, as in WebGL and three.js. Angles in documents are degrees. */
export type Vec3 = [number, number, number];
export type Mat4 = Float64Array;
export const RAD = Math.PI / 180;

export const identity = (): Mat4 => { const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
/** Move, then turn (x, then y, then z, matching three.js 'XYZ'), then scale. */
export function compose(p: readonly number[], deg: readonly number[], s: readonly number[]): Mat4 {
  const a = Math.cos(deg[0] * RAD), b = Math.sin(deg[0] * RAD), c = Math.cos(deg[1] * RAD), d = Math.sin(deg[1] * RAD), e = Math.cos(deg[2] * RAD), f = Math.sin(deg[2] * RAD);
  return Float64Array.of(
    c * e * s[0], (a * f + b * e * d) * s[0], (b * f - a * e * d) * s[0], 0,
    -c * f * s[1], (a * e - b * f * d) * s[1], (b * e + a * f * d) * s[1], 0,
    d * s[2], -b * c * s[2], a * c * s[2], 0, p[0], p[1], p[2], 1);
}
export function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
  return o;
}
export const apply = (m: Mat4, x: number, y: number, z: number): Vec3 => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
export function quaternion(deg: readonly number[]): [number, number, number, number] {
  const [x, y, z] = deg.map((v) => (v * RAD) / 2), a = Math.cos(x), b = Math.cos(y), c = Math.cos(z), p = Math.sin(x), q = Math.sin(y), r = Math.sin(z);
  return [p * b * c + a * q * r, a * q * c - p * b * r, a * b * r + p * q * c, a * b * c - p * q * r];
}
export const sub = (a: readonly number[], b: readonly number[]): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: readonly number[], b: readonly number[]): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: readonly number[]): Vec3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
