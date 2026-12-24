import * as THREE from 'three';
import type { Grid } from './core/grid.ts';
import { RAD } from './core/math.ts';
import { FACES, mesh, SHADE, triangles } from './core/mesh.ts';
import type { Frame, Item } from './core/scene.ts';

/**
 * Shows frames in a browser with three.js, for playing at full speed. It takes the very same frames as the still renderer, so what an
 * agent sees in a picture is what a player sees on screen; only the light differs a little.
 */
const shapes = new WeakMap<Grid, THREE.BufferGeometry>();
export function geometry(g: Grid): THREE.BufferGeometry {
  let o = shapes.get(g); if (o) return o; const q = mesh(g), n = q.count * 4, nor = new Int8Array(n * 3), col = new Float32Array(n * 3), fx = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) { const f = i >> 2, face = FACES[q.face[f]], l = q.fx[f] & 2 ? 1 : SHADE[q.ao[i]] * face[3]; for (let k = 0; k < 3; k++) { nor[i * 3 + k] = face[k]; col[i * 3 + k] = q.rgb[f * 3 + k] * l; } fx[i * 2] = q.fx[f] & 1; fx[i * 2 + 1] = q.fx[f] & 2 ? 1 : 0; }
  o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(q.corner), 3)); o.setAttribute('normal', new THREE.Int8BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setAttribute('fx', new THREE.Uint8BufferAttribute(fx, 2)); o.setIndex(triangles(q)); o.computeBoundingSphere(); shapes.set(g, o); return o;
}
/** One material for everything. Team color travels with each copy; glowing cells light themselves. */
export function voxelMaterial(lamps = { value: 1 }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.lamps = lamps;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fx; attribute vec3 team; varying float vGlow;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(vec3(1.0), team, fx.x); vGlow = fx.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float lamps;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * (0.7 + lamps * 0.5);');
  };
  return m;
}
/** All copies of one part share one draw, so a crowd costs little more than one figure. */
class Batch {
  mesh: THREE.InstancedMesh; n = 0; private team: THREE.InstancedBufferAttribute; private grid: Grid; private mat: THREE.Material;
  constructor(g: Grid, mat: THREE.Material, size = 4) { this.grid = g; this.mat = mat; [this.mesh, this.team] = this.make(size); }
  private make(size: number): [THREE.InstancedMesh, THREE.InstancedBufferAttribute] { const src = geometry(this.grid), o = new THREE.BufferGeometry(), team = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3); for (const k of Object.keys(src.attributes)) o.setAttribute(k, src.attributes[k]); o.setIndex(src.index); o.setAttribute('team', team); const m = new THREE.InstancedMesh(o, this.mat, size); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return [m, team]; }
  add(it: Item, part: number, scene: THREE.Object3D) {
    if (this.n >= this.mesh.instanceMatrix.count) { const old = this.mesh, was = this.team; [this.mesh, this.team] = this.make(old.instanceMatrix.count * 2); this.mesh.instanceMatrix.array.set(old.instanceMatrix.array); this.team.array.set(was.array); scene.add(this.mesh); scene.remove(old); old.dispose(); }
    this.mesh.instanceMatrix.array.set(it.parts[part], this.n * 16); this.team.setXYZ(this.n++, ...it.team);
  }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.team.needsUpdate = true; this.n = 0; }
}
export class SceneView {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 500); readonly renderer: THREE.WebGLRenderer;
  private lamps = { value: 1 }; private mat = voxelMaterial(this.lamps); private batches = new Map<Grid, Batch>(); private sun = new THREE.DirectionalLight(); private hemi = new THREE.HemisphereLight(); private spots = Array.from({ length: 8 }, () => new THREE.PointLight('#fff', 0, 6, 1.3)); private sky = ''; private back = document.createElement('canvas');
  constructor(el: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true }); this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.shadowMap.enabled = true; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1; el.append(this.renderer.domElement);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.scene.add(this.sun, this.sun.target, this.hemi, ...this.spots);
    const fit = () => { this.renderer.setSize(el.clientWidth || 2, el.clientHeight || 2); this.camera.aspect = (el.clientWidth || 2) / (el.clientHeight || 2); }; new ResizeObserver(fit).observe(el); fit();
  }
  show(f: Frame) {
    for (const it of f.items) it.model.parts.forEach((p, i) => { if (!p.grid.count) return; let b = this.batches.get(p.grid); if (!b) { this.batches.set(p.grid, (b = new Batch(p.grid, this.mat))); this.scene.add(b.mesh); } b.add(it, i, this.scene); }); for (const b of this.batches.values()) b.done();
    const { view: v, mood: m } = f, a = v.turn * RAD, e = v.tilt * RAD, fov = v.fov || 6, asp = this.camera.aspect, d = (v.radius * Math.max(1, 1 / asp)) / Math.sin((fov * RAD) / 2); this.camera.fov = fov; this.camera.near = Math.max(0.1, d - v.radius * 8); this.camera.far = d + v.radius * 14; this.camera.position.set(v.target[0] + Math.sin(a) * Math.cos(e) * d, v.target[1] + Math.sin(e) * d, v.target[2] + Math.cos(a) * Math.cos(e) * d); this.camera.lookAt(...v.target); this.camera.updateProjectionMatrix();
    const sa = m.from[0] * RAD, sb = m.from[1] * RAD, r = v.radius * 2.6, c = this.sun.shadow.camera; this.sun.color.set(m.sun); this.sun.intensity = m.power * 1.9; this.hemi.color.set(m.sky); this.hemi.groundColor.set(m.earth); this.hemi.intensity = m.fill * 3; this.sun.target.position.set(...v.target); this.sun.position.set(v.target[0] + Math.sin(sa) * Math.cos(sb) * r * 2, v.target[1] + Math.sin(sb) * r * 2, v.target[2] + Math.cos(sa) * Math.cos(sb) * r * 2); if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 0.1; c.far = r * 4; c.updateProjectionMatrix(); }
    this.lamps.value = m.lamps; const far = (l: { at: number[] }) => Math.hypot(l.at[0] - v.target[0], l.at[1] - v.target[1], l.at[2] - v.target[2]), near = [...f.lamps].sort((p, q) => far(p) - far(q)); this.spots.forEach((s, i) => { const l = near[i]; s.intensity = l ? l.power * m.lamps * 2 : 0; if (l) { s.position.set(...l.at); s.color.setRGB(...l.rgb); } });
    if (this.sky !== m.back.join()) { this.sky = m.back.join(); this.back.width = 2; this.back.height = 128; const g = this.back.getContext('2d')!, k = g.createLinearGradient(0, 0, 0, 128); k.addColorStop(0, m.back[0]); k.addColorStop(1, m.back[1]); g.fillStyle = k; g.fillRect(0, 0, 2, 128); const t = new THREE.CanvasTexture(this.back); t.colorSpace = THREE.SRGBColorSpace; this.scene.background = t; }
    this.renderer.render(this.scene, this.camera);
  }
  /** Where on flat ground of this height a screen point lands, in blocks. */
  pick(x: number, y: number, height = 0): [number, number] | null { const b = this.renderer.domElement.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.camera); const p = r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), new THREE.Vector3()); return p ? [p.x, p.z] : null; }
}
