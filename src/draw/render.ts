import { linear, type Rgb } from '../core/color.ts';
import { cross, dot, RAD, sub, unit, type Vec3 } from '../core/math.ts';
import { FACES, mesh, SHADE } from '../core/mesh.ts';
import type { Frame, View } from '../core/scene.ts';
import { mist, reaches, shadeOf } from './shade.ts';

/**
 * Draws a frame with the processor alone: no browser, no graphics card, the same picture on every machine. First it finds which face
 * covers each pixel, then it lights each pixel once: sun with soft shadow edges, sky and earth fill, corner shading, lamps, glow.
 */
export interface Picture { width: number; height: number; /** RGBA bytes, straight alpha. */ data: Uint8Array; seen: Seen[] }
/** What the picture really shows. An agent can read this instead of guessing from pixels. */
export interface Seen { actor: string; /** Share of the picture, 0 to 1. */ share: number; /** x, y, width, height in pixels. */ box: [number, number, number, number]; /** Runs off the edge. */ cut: boolean }
export interface Options { width: number; height: number; /** Samples per pixel each way. */ fine?: number; /** Leave the background see-through. */ clear?: boolean; /** Shadow map size; 0 turns shadows off. */ shadow?: number }

const film = (x: number) => { const v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return v <= 0 ? 0 : v >= 1 ? 1 : v; };
const GAMMA = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });

interface Soup { n: number; p: Float32Array; nrm: Float32Array; rgb: Float32Array; ao: Uint8Array; glow: Uint8Array; owner: Uint16Array }
/** All faces of the frame, in world space. */
function gather(f: Frame): Soup {
  let n = 0; for (const it of f.items) for (const p of it.model.parts) n += mesh(p.grid).count;
  const s: Soup = { n, p: new Float32Array(n * 12), nrm: new Float32Array(n * 3), rgb: new Float32Array(n * 3), ao: new Uint8Array(n * 4), glow: new Uint8Array(n), owner: new Uint16Array(n) }; let o = 0;
  f.items.forEach((it, who) => it.model.parts.forEach((part, k) => {
    const q = mesh(part.grid), m = it.parts[k], N = FACES.map(([x, y, z]) => unit([m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]));
    s.ao.set(q.ao, o * 4);
    for (let i = 0; i < q.count; i++, o++) {
      for (let c = 0; c < 4; c++) { const a = (i * 4 + c) * 3, x = q.corner[a], y = q.corner[a + 1], z = q.corner[a + 2], b = (o * 4 + c) * 3; s.p[b] = m[0] * x + m[4] * y + m[8] * z + m[12]; s.p[b + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; s.p[b + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; }
      const v = N[q.face[i]], team = q.fx[i] & 1, k = FACES[q.face[i]][3]; s.nrm[o * 3] = v[0]; s.nrm[o * 3 + 1] = v[1]; s.nrm[o * 3 + 2] = v[2]; s.glow[o] = q.fx[i] & 2; s.owner[o] = who;
      for (let c = 0; c < 3; c++) s.rgb[o * 3 + c] = q.rgb[i * 3 + c] * (team ? it.team[c] : 1) * (q.fx[i] & 2 ? 1 : k);
    }
  }));
  return s;
}

/** Fills one face of four screen points (x, y, nearness). Larger nearness wins. */
function fill(P: Float64Array, id: number, W: number, H: number, near: Float32Array, who: Int32Array | null) {
  for (let t = 0; t < 2; t++) {
    const a = 0, b = t ? 6 : 3, c = t ? 9 : 6, ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (area === 0) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (x0 > x1 || y0 > y1) continue;
    const q = 1 / area, ua = (by - cy) * q, ub = (cx - bx) * q, va = (cy - ay) * q, vb = (ax - cx) * q, za = P[a + 2], zb = P[b + 2], zc = P[c + 2];
    const dz = ua * za + va * zb - (ua + va) * zc;
    for (let y = y0; y <= y1; y++) {
      let u = ua * (x0 + 0.5 - bx) + ub * (y + 0.5 - by), v = va * (x0 + 0.5 - cx) + vb * (y + 0.5 - cy), z = u * za + v * zb + (1 - u - v) * zc, i = y * W + x0;
      for (let x = x0; x <= x1; x++, i++) { if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7 && z > near[i]) { near[i] = z; if (who) who[i] = id; } u += ua; v += va; z += dz; }
    }
  }
}

export interface Lens { eye: Vec3; right: Vec3; up: Vec3; ahead: Vec3; /** Half height of the view: per block of distance, or in blocks when flat. */ half: number; flat: boolean; dist: number }
export function lensOf(v: View, w: number, h: number): Lens {
  const a = v.turn * RAD, b = v.tilt * RAD, out: Vec3 = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], flat = v.fov <= 0, fit = h / Math.min(h, w), half = flat ? v.radius * fit : Math.tan((v.fov * RAD) / 2);
  const dist = flat ? v.radius * 4 + 40 : (v.radius * fit) / Math.sin((v.fov * RAD) / 2), ahead: Vec3 = [-out[0], -out[1], -out[2]], right = unit([Math.cos(a), 0, -Math.sin(a)]);
  return { eye: [v.target[0] + out[0] * dist, v.target[1] + out[1] * dist, v.target[2] + out[2] * dist], right, up: cross(right, ahead), ahead, half, flat, dist };
}

export function render(f: Frame, o: Options): Picture {
  const fine = o.fine ?? 2, W = o.width * fine, H = o.height * fine, s = gather(f), L = lensOf(f.view, W, H), { eye, right, up, ahead, half, flat } = L, near = new Float32Array(W * H), who = new Int32Array(W * H).fill(-1), P = new Float64Array(12), mood = f.mood;
  if (flat) near.fill(-1e9); const kx = H / 2 / half, NEAR = 0.05;
  for (let i = 0; i < s.n; i++) {
    const b = i * 12, x = s.p[b] - eye[0], y = s.p[b + 1] - eye[1], z = s.p[b + 2] - eye[2], a = i * 3; if (flat ? s.nrm[a] * ahead[0] + s.nrm[a + 1] * ahead[1] + s.nrm[a + 2] * ahead[2] >= 0 : s.nrm[a] * x + s.nrm[a + 1] * y + s.nrm[a + 2] * z >= 0) continue; let bad = false;
    for (let c = 0; c < 4; c++) { const q = b + c * 3, px = s.p[q] - eye[0], py = s.p[q + 1] - eye[1], pz = s.p[q + 2] - eye[2], d = px * ahead[0] + py * ahead[1] + pz * ahead[2]; if (d < NEAR) { bad = true; break; } const k = flat ? kx : kx / d; P[c * 3] = W / 2 + (px * right[0] + py * right[1] + pz * right[2]) * k; P[c * 3 + 1] = H / 2 - (px * up[0] + py * up[1] + pz * up[2]) * k; P[c * 3 + 2] = flat ? -d : 1 / d; }
    if (!bad) fill(P, i, W, H, near, who);
  }

  // Sun: a flat view from where it stands, wide enough for what the camera sees.
  const sa = mood.from[0] * RAD, sb = mood.from[1] * RAD, sun: Vec3 = [Math.sin(sa) * Math.cos(sb), Math.sin(sb), Math.cos(sa) * Math.cos(sb)], sr = unit(cross([0, 1, 0], sun)), su = cross(sun, sr), S = o.shadow ?? 2048, reach = f.view.radius * 2.6 * Math.max(1, Math.min(2, o.width / o.height)), sk = S / 2 / reach, dark = new Float32Array(S * S).fill(-1e9), mid = f.view.target;
  if (S) for (let i = 0; i < s.n; i++) {
    const a = i * 3; if (s.nrm[a] * sun[0] + s.nrm[a + 1] * sun[1] + s.nrm[a + 2] * sun[2] <= 0) continue;
    for (let c = 0; c < 4; c++) { const q = i * 12 + c * 3, x = s.p[q] - mid[0], y = s.p[q + 1] - mid[1], z = s.p[q + 2] - mid[2]; P[c * 3] = S / 2 + (x * sr[0] + y * sr[1] + z * sr[2]) * sk; P[c * 3 + 1] = S / 2 + (x * su[0] + y * su[1] + z * su[2]) * sk; P[c * 3 + 2] = x * sun[0] + y * sun[1] + z * sun[2]; }
    fill(P, i, S, S, dark, null);
  }
  const slack = 2.2 / sk, lit = (x: number, y: number, z: number, n: number) => {
    if (!S) return 1; const k = slack * 0.8; x += s.nrm[n] * k - mid[0]; y += s.nrm[n + 1] * k - mid[1]; z += s.nrm[n + 2] * k - mid[2];
    const u = S / 2 + (x * sr[0] + y * sr[1] + z * sr[2]) * sk - 0.5, v = S / 2 + (x * su[0] + y * su[1] + z * su[2]) * sk - 0.5, d = x * sun[0] + y * sun[1] + z * sun[2] + slack * 0.5; const ui = Math.floor(u), vi = Math.floor(v); if (ui < 1 || vi < 1 || ui > S - 3 || vi > S - 3) return 1;
    const fu = u - ui, fv = v - vi; let r = 0; // 4 by 4 taps, blended at the rim, so edges slide smoothly between frames
    for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) if (dark[(vi + b) * S + ui + a] <= d) r += (a === -1 ? 1 - fu : a === 2 ? fu : 1) * (b === -1 ? 1 - fv : b === 2 ? fv : 1);
    return r / 9;
  };

  const sunC = linear(mood.sun).map((c) => c * mood.power) as Rgb, sky = linear(mood.sky).map((c) => c * mood.fill) as Rgb, earth = linear(mood.earth).map((c) => c * mood.fill) as Rgb, top = linear(mood.back[0]), low = linear(mood.back[1]), lamps = f.lamps.filter((l) => l.power * mood.lamps > 0.01 && Math.hypot(...sub(l.at, mid)) < f.view.radius * 2.2 * Math.max(1, o.height / o.width) + 6), glowW = Math.ceil(W / 8), glowH = Math.ceil(H / 8), bloom = new Float32Array(glowW * glowH * 3);
  const shade = mood.shade ?? 0, wet = mood.wet ?? 0, haze = (mood.haze ?? 0) * 0.05 * mood.lamps, expose = mood.expose ?? 1, soften = f.view.blur ?? 0, off = soften ? new Float32Array(o.width * o.height) : null;
  const weigh = (l: (typeof lamps)[number]) => { const v = sub(l.at, mid); return l.power / (1 + dot(v, v) * 0.3); }, dims = new Map(shade ? [...lamps].sort((a, b) => weigh(b) - weigh(a)).slice(0, 5).map((l) => [l, shadeOf(l, s, fill)]) : []), shades = lamps.map((l) => dims.get(l) ?? null);
  const out = new Float32Array(o.width * o.height * 4), share = new Uint32Array(f.items.length), box = f.items.map(() => [1e9, 1e9, -1, -1]), fog = mood.fog ?? 0;
  // Each face is lit once per finished pixel, however many samples it covers there: edges stay smooth and flat areas cost a quarter.
  const N = fine * fine, face = new Int32Array(N), many = new Int32Array(N), first = new Int32Array(N);
  for (let Y = 0; Y < o.height; Y++) {
    const g = ((Y + 0.5) / o.height) ** 0.85, bg0 = top[0] + (low[0] - top[0]) * g, bg1 = top[1] + (low[1] - top[1]) * g, bg2 = top[2] + (low[2] - top[2]) * g;
    for (let X = 0; X < o.width; X++) {
      const to = (Y * o.width + X) * 4; let kinds = 0;
      for (let b = 0; b < fine; b++) for (let a = 0; a < fine; a++) { const i = (Y * fine + b) * W + X * fine + a, q = who[i]; let k = 0; while (k < kinds && face[k] !== q) k++; if (k === kinds) { face[k] = q; many[k] = 0; first[k] = i; kinds++; } many[k]++; }
      for (let j = 0; j < kinds; j++) {
        const q = face[j], part = many[j] / N, i = first[j]; if (q < 0) { if (off) off[Y * o.width + X] += part; if (!o.clear) { let h0 = 0, h1 = 0, h2 = 0; if (haze) { const vx = (X + 0.5 - o.width / 2) / (kx / fine), vy = (o.height / 2 - Y - 0.5) / (kx / fine), g0 = ahead[0] + right[0] * vx + up[0] * vy, g1 = ahead[1] + right[1] * vx + up[1] * vy, g2 = ahead[2] + right[2] * vx + up[2] * vy, g = Math.hypot(g0, g1, g2); if (!flat) for (const l of lamps) { const k = mist(eye[0], eye[1], eye[2], g0 / g, g1 / g, g2 / g, L.dist * 3, l) * l.power * haze; h0 += l.rgb[0] * k; h1 += l.rgb[1] * k; h2 += l.rgb[2] * k; } } out[to] += (bg0 + film(h0)) * part; out[to + 1] += (bg1 + film(h1)) * part; out[to + 2] += (bg2 + film(h2)) * part; } continue; }
        const y = Math.floor(i / W), x = i - y * W, d = flat ? -near[i] : 1 / near[i], vx = (x + 0.5 - W / 2) / kx, vy = (H / 2 - y - 0.5) / kx, m = flat ? 1 : d, px = eye[0] + ahead[0] * d + (right[0] * vx + up[0] * vy) * m, py = eye[1] + ahead[1] * d + (right[1] * vx + up[1] * vy) * m, pz = eye[2] + ahead[2] * d + (right[2] * vx + up[2] * vy) * m;
        const n = q * 3, nx = s.nrm[n], ny = s.nrm[n + 1], nz = s.nrm[n + 2], cr = s.rgb[n], cg = s.rgb[n + 1], cb = s.rgb[n + 2], w = s.owner[q], bx = box[w]; share[w] += many[j]; if (X < bx[0]) bx[0] = X; if (Y < bx[1]) bx[1] = Y; if (X > bx[2]) bx[2] = X; if (Y > bx[3]) bx[3] = Y; let r = 0, gg = 0, b = 0;
        if (s.glow[q]) {
          const k = 0.62 + mood.lamps * 0.24; r = cr * k; gg = cg * k; b = cb * k; const e = ((y >> 3) * glowW + (x >> 3)) * 3, h = (mood.lamps / 64) * many[j]; bloom[e] += cr * h; bloom[e + 1] += cg * h; bloom[e + 2] += cb * h;
        } else {
          // Corner shading, blended across the face.
          const c = q * 12, p = s.p, e1x = p[c + 3] - p[c], e1y = p[c + 4] - p[c + 1], e1z = p[c + 5] - p[c + 2], e2x = p[c + 9] - p[c], e2y = p[c + 10] - p[c + 1], e2z = p[c + 11] - p[c + 2], rx = px - p[c], ry = py - p[c + 1], rz = pz - p[c + 2];
          let u = (rx * e1x + ry * e1y + rz * e1z) / (e1x * e1x + e1y * e1y + e1z * e1z), v = (rx * e2x + ry * e2y + rz * e2z) / (e2x * e2x + e2y * e2y + e2z * e2z); u = u < 0 ? 0 : u > 1 ? 1 : u; v = v < 0 ? 0 : v > 1 ? 1 : v;
          const A = q * 4, ao = (SHADE[s.ao[A]] * (1 - u) + SHADE[s.ao[A + 1]] * u) * (1 - v) + (SHADE[s.ao[A + 3]] * (1 - u) + SHADE[s.ao[A + 2]] * u) * v;
          const nl = nx * sun[0] + ny * sun[1] + nz * sun[2], k = nl > 0 ? (nl * lit(px, py, pz, n)) / 1.6 : 0, h = ny * 0.5 + 0.5;
          let l0 = sunC[0] * k + earth[0] + (sky[0] - earth[0]) * h, l1 = sunC[1] * k + earth[1] + (sky[1] - earth[1]) * h, l2 = sunC[2] * k + earth[2] + (sky[2] - earth[2]) * h;
          for (let li = 0; li < lamps.length; li++) { const l = lamps[li], ax = l.at[0] - px, ay = l.at[1] - py, az = l.at[2] - pz, dd = ax * ax + ay * ay + az * az; if (dd > 36) continue; const q = l.room; if (q && (px + nx * 0.02 < q[0] || py + ny * 0.02 < q[1] || pz + nz * 0.02 < q[2] || px + nx * 0.02 > q[3] || py + ny * 0.02 > q[4] || pz + nz * 0.02 > q[5])) continue; const dl = Math.sqrt(dd) || 1, face = Math.max(0, (nx * ax + ny * ay + nz * az) / dl) * 0.85 + 0.15, e = 1 - dd / 36, sh = shades[li], kk = ((l.power * mood.lamps * 1.35 * face * e * e) / (0.45 + dd)) * (sh ? 1 - shade * (1 - reaches(sh, px + nx * 0.03, py + ny * 0.03, pz + nz * 0.03)) : 1); l0 += l.rgb[0] * kk; l1 += l.rgb[1] * kk; l2 += l.rgb[2] * kk; }
          r = cr * l0 * ao; gg = cg * l1 * ao; b = cb * l2 * ao;
          // Wet ground: a lamp's mirror image, drawn out toward the eye and broken up cell by cell.
          if (wet && ny > 0.9) { const ex = px - eye[0], ey = py - eye[1], ez = pz - eye[2], el = Math.hypot(ex, ey, ez), cx = Math.floor(px * 16), cz = Math.floor(pz * 16), j1 = (((cx * 73856093) ^ (cz * 19349663)) >>> 0) % 97 / 97 - 0.5, j2 = (((cx * 83492791) ^ (cz * 29986577)) >>> 0) % 89 / 89 - 0.5, R0 = ex / el + j1 * 0.05, R1 = -ey / el, R2 = ez / el + j2 * 0.05, sheen = wet * (0.35 + 0.65 * (1 - R1) ** 2); r += low[0] * sheen * 0.12; gg += low[1] * sheen * 0.12; b += low[2] * sheen * 0.12;
            for (const l of lamps) { if (l.room) continue; const ax = l.at[0] - px, ay = l.at[1] - py, az = l.at[2] - pz, k = ax * R0 + ay * R1 + az * R2; if (k <= 0 || k > 16) continue; const d0 = ax - R0 * k, d1 = ay - R1 * k, d2 = az - R2 * k, flatten = (d0 * d0 + d2 * d2) * 7 + d1 * d1 * 0.9, m = l.power * mood.lamps * sheen * 0.85 * Math.exp(-flatten); if (m > 0.002) { r += l.rgb[0] * m; gg += l.rgb[1] * m; b += l.rgb[2] * m; } } }
        }
        if (fog) { const k = 1 - Math.exp(-Math.max(0, d - L.dist) * fog); r += (bg0 - r) * k; gg += (bg1 - gg) * k; b += (bg2 - b) * k; }
        if (haze) { const ex = px - eye[0], ey = py - eye[1], ez = pz - eye[2], el = Math.hypot(ex, ey, ez); for (const l of lamps) { const k = mist(eye[0], eye[1], eye[2], ex / el, ey / el, ez / el, el, l) * l.power * haze; r += l.rgb[0] * k; gg += l.rgb[1] * k; b += l.rgb[2] * k; } }
        if (expose !== 1) { r *= expose; gg *= expose; b *= expose; }
        if (off) off[Y * o.width + X] += part * Math.min(1, Math.max(0, (Math.abs(d - L.dist) / d) * 5.5 * soften - 0.12));
        out[to + 3] += part; out[to] += film(r) * part; out[to + 1] += film(gg) * part; out[to + 2] += film(b) * part;
      }
    }
  }
  if (off) defocus(out, off, o.width, o.height, Math.max(1, Math.round((o.height / 170) * Math.min(1.5, soften * 1.5))));
  const soft = blur(bloom, glowW, glowH, Math.max(2, Math.round(H / 8 / 26))), data = new Uint8Array(o.width * o.height * 4);
  for (let y = 0, i = 0; y < o.height; y++) for (let x = 0; x < o.width; x++, i += 4) {
    const a = o.clear ? out[i + 3] : 1, u = Math.max(0, Math.min(glowW - 1.001, ((x + 0.5) * fine) / 8 - 0.5)), v = Math.max(0, Math.min(glowH - 1.001, ((y + 0.5) * fine) / 8 - 0.5)), ui = Math.floor(u), vi = Math.floor(v), fu = u - ui, fv = v - vi, e = (vi * glowW + ui) * 3;
    const edge = o.clear ? 1 : 1 - 0.2 * Math.min(1, Math.max(0, Math.hypot(x / o.width - 0.5, y / o.height - 0.5) - 0.35) / 0.36);
    for (let c = 0; c < 3; c++) { let k = out[i + c] / (o.clear ? a || 1 : 1); if (!o.clear || a) k += ((soft[e + c] * (1 - fu) + soft[e + 3 + c] * fu) * (1 - fv) + (soft[e + glowW * 3 + c] * (1 - fu) + soft[e + glowW * 3 + 3 + c] * fu) * fv) * 0.75; k *= edge; data[i + c] = GAMMA[k >= 1 ? 4096 : k <= 0 ? 0 : (k * 4096) | 0]; }
    data[i + 3] = Math.round(a * 255);
  }
  const all = o.width * o.height * fine * fine;
  return { width: o.width, height: o.height, data, seen: f.items.map((it, i) => ({ actor: it.actor, share: +(share[i] / all).toFixed(4), box: (share[i] ? [box[i][0], box[i][1], box[i][2] - box[i][0] + 1, box[i][3] - box[i][1] + 1] : [0, 0, 0, 0]) as Seen['box'], cut: share[i] > 0 && (box[i][0] === 0 || box[i][1] === 0 || box[i][2] === o.width - 1 || box[i][3] === o.height - 1) })) };
}
/** Three sliding averages each way, close to a round blur and cheap at any size. */
function blur(a: Float32Array, w: number, h: number, r: number): Float32Array {
  let s: Float32Array = a, t: Float32Array = new Float32Array(a.length); const k = 1 / (r * 2 + 1);
  for (let pass = 0; pass < 3; pass++) for (const [n, m, sn, sm] of [[w, h, 3, w * 3], [h, w, w * 3, 3]]) {
    for (let j = 0; j < m; j++) for (let c = 0; c < 3; c++) { const o = j * sm + c, at = (i: number) => (i < 0 || i >= n ? 0 : s[o + i * sn]); let sum = 0; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { t[o + i * sn] = sum * k; sum += at(i + r + 1) - at(i - r); } }
    [s, t] = [t, s];
  }
  return s;
}
/** Softens each pixel by how far out of focus it is. Sharp things never smear into the soft ones behind them. */
function defocus(out: Float32Array, off: Float32Array, w: number, h: number, r: number) {
  const W = Math.ceil(w / 2), H = Math.ceil(h / 2), col = new Float32Array(W * H * 3), sum = new Float32Array(W * H * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, j = ((y >> 1) * W + (x >> 1)) * 3, k = off[i] + 1e-4; for (let c = 0; c < 3; c++) { col[j + c] += out[i * 4 + c] * k; sum[j + c] += k; } }
  const A = blur(col, W, H, r), B = blur(sum, W, H, r);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, k = off[i]; if (k < 0.01) continue; const u = Math.max(0, Math.min(W - 1.001, (x + 0.5) / 2 - 0.5)), v = Math.max(0, Math.min(H - 1.001, (y + 0.5) / 2 - 0.5)), ui = Math.floor(u), vi = Math.floor(v), fu = u - ui, fv = v - vi, j = (vi * W + ui) * 3, D = W * 3; for (let c = 0; c < 3; c++) { const g = (a: Float32Array) => (a[j + c] * (1 - fu) + a[j + 3 + c] * fu) * (1 - fv) + (a[j + D + c] * (1 - fu) + a[j + D + 3 + c] * fu) * fv; out[i * 4 + c] += (g(A) / (g(B) || 1) - out[i * 4 + c]) * Math.min(1, k * 1.6); } }
}
/** Where a point in blocks lands in the picture. */
export function project(v: View, w: number, h: number, p: Vec3): [number, number] { const L = lensOf(v, w, h), d = sub(p, L.eye), k = h / 2 / L.half / (L.flat ? 1 : dot(d, L.ahead)); return [w / 2 + dot(d, L.right) * k, h / 2 - dot(d, L.up) * k]; }
