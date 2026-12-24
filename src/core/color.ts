export type Rgb = [number, number, number];
/** sRGB byte to linear light. */
export const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const s = i / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
export const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
export const hexInt = (s: string) => parseInt(s.slice(1), 16);
export const intHex = (n: number) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
export const linear = (hex: string): Rgb => { const n = hexInt(hex); return [LINEAR[n >> 16], LINEAR[(n >> 8) & 255], LINEAR[n & 255]]; };
export const mixHex = (a: string, b: string, t: number) => { const p = hexInt(a), q = hexInt(b), ch = (k: number) => Math.round(((p >> k) & 255) * (1 - t) + ((q >> k) & 255) * t) << k; return intHex(ch(16) | ch(8) | ch(0)); };
