/**
 * The two documents everything is made from. A ModelDoc is one thing built of voxels; a SceneDoc puts models, a camera and light
 * together over time. Both are plain JSON, so an agent can write, diff, patch and store them without running any code.
 *
 * Space: x is right, y is up, and a model faces +z. Models are measured in voxels, scenes in blocks (16 voxels unless `unit` says so).
 */
import type { Vec3 } from './math.ts';

export type Style = 'flat' | 'plain' | 'rough' | 'plank' | 'stave' | 'brick' | 'shingle' | 'thatch' | 'tile';
export interface Paint {
  /** Dark to light. Styles step along it; there are no gradients. */
  ramp?: string[]; style?: Style; seed?: number;
  /** Size of the pattern in voxels. */
  grain?: number;
  /** Gives off light. */
  glow?: boolean;
  /** Takes the owner's color, chosen per actor in a scene. */
  team?: boolean;
}

interface Common { paint?: string; /** add: fill cells. cut: empty them. tint: repaint only cells that exist. */ mode?: 'add' | 'cut' | 'tint'; /** Also do it on the other side of x = 0. */ mirror?: boolean }
export type Shape = Common & (
  | { shape: 'box'; at: Vec3; size: Vec3; /** Take off the upright edges. */ round?: boolean; /** Take off the top edges too. */ cap?: boolean }
  | { shape: 'disc'; at: Vec3; r: number; /** Radius at the top, for cones. */ r2?: number; h?: number; /** Inner radius, for rings. */ hole?: number; axis?: 'x' | 'y' | 'z' }
  | { shape: 'ball'; at: Vec3; r: number | Vec3 }
  | { shape: 'line'; from: Vec3; to: Vec3; thick?: number }
  /** Pixel art on one face. `at` is the top left cell as seen from that side; '.' and ' ' are empty. */
  | { shape: 'stamp'; at: Vec3; face?: 'front' | 'back' | 'left' | 'right' | 'top'; rows: string[]; key: Record<string, string>; deep?: number }
  /** Rolling ground. `top` paints the uppermost cell of each column. */
  | { shape: 'terrain'; at: Vec3; size: [number, number]; base: number; hills?: number; wave?: number; seed?: number; top?: string; /** Round island instead of a rectangle. */ island?: boolean }
  /** Raw cells for imports: five numbers per run along x: x, y, z, length, color index. */
  | { shape: 'cells'; colors: string[]; runs: number[]; glows?: number[]; teams?: number[] }
);
export type ShapeName = Shape['shape'];

export interface PartDoc { name: string; /** The point it turns around, in model space. Its shapes are measured from here. */ pivot?: Vec3; parent?: string; shapes?: Shape[]; /** A flipped copy of another part, pivot included. */ mirrorOf?: string }

export type Ease = 'linear' | 'smooth' | 'in' | 'out' | 'hold';
export type Key<T> = [time: number, value: T, ease?: Ease];
/** Anything that can change over time: a plain value, or keys. The ease on a key shapes the way to the next one. */
export type Track<T> = T | { keys: Key<T>[]; loop?: boolean };
export interface Clip { length: number; loop?: boolean; /** Start from this rig clip and replace only the tracks written here; `length` and `loop` may then be left out. */ like?: string; /** Part name, or `root` for the whole model. rot is degrees, move is voxels. */ tracks: Record<string, { rot?: Key<Vec3>[]; move?: Key<Vec3>[]; scale?: Key<Vec3>[] }> }
export type Rig = 'biped' | 'quad' | 'float' | 'none';

export interface ModelDoc {
  voxel: 1; kind: 'model'; name: string; note?: string;
  /** Size of one voxel in blocks. */
  unit?: number;
  paints?: Record<string, Paint | string>;
  parts: PartDoc[];
  /** Gives ready-made clips to parts with the usual names. */
  rig?: Rig;
  clips?: Record<string, Clip | (Partial<Clip> & { like: string })>;
  /** `tris`: triangle budget. `floats`: allowed not to touch the ground. */
  rules?: { tris?: number; floats?: boolean };
}

export interface Mood { sun: string; power: number; /** Where the sun is: degrees around, degrees up. */ from: [number, number]; sky: string; earth: string; fill: number; back: [string, string]; /** Strength of lamps, windows and flames. */ lamps: number; fog?: number;
  /** Lamps cast shadows, this dark: 0 to 1. The five that matter most to the view do. */ shade?: number;
  /** Rain on the ground: lamps and signs are mirrored in it, 0 to 1. */ wet?: number;
  /** Air that catches light around lamps, 0 to 1. */ haze?: number;
  /** Brighter above 1, darker below. */ expose?: number }
export interface Actor {
  id: string; model: string;
  at?: Track<Vec3>;
  /** Degrees; 0 faces +z. 'path' faces the way it moves. */
  turn?: Track<number> | 'path';
  scale?: Track<number>; team?: string;
  clip?: Track<string>; speed?: number;
  /** Stand on top of this actor; y becomes height above it. */
  on?: string;
  /** Ride on a part of another actor. `at` is then in voxels of that part. */
  hold?: { actor: string; part: string };
  /** Only there between these times. */
  during?: [number, number];
  /** Place many copies at random. `clear` is the gap to leave between their edges and anything else, in blocks. */
  scatter?: { count: number; area: [number, number, number, number]; seed?: number; clear?: number; size?: [number, number] };
}
export interface Camera { target?: Track<Vec3>; /** Blocks from the target to the edge of the view. */ radius?: Track<number>; turn?: Track<number>; tilt?: Track<number>; /** Degrees; 0 is flat, with no perspective. */ fov?: number; /** Keep this actor in the middle. */ follow?: string; /** Soften what is nearer or farther than the target, 0 to 1. Good for faces. */ blur?: Track<number> }
export interface SceneDoc {
  voxel: 1; kind: 'scene'; name: string; note?: string;
  /** Name to a document, or to a path beside this file. */
  models: Record<string, ModelDoc | string>;
  actors: Actor[]; camera?: Camera;
  mood?: string | Partial<Mood> & { base?: string };
  size?: [number, number]; length?: number; fps?: number;
  /** Closed boxes in blocks, [x0, y0, z0, x1, y1, z1]. A lamp inside one lights only what is inside it, so light does not pass through floors. */
  rooms?: [number, number, number, number, number, number][];
}
export type Doc = ModelDoc | SceneDoc | import('../engine/project.ts').GameDoc | import('../film.ts').FilmDoc;

/** One thing worth telling the author. `path` points into the document and `fix` says what to do about it. */
export interface Issue { level: 'error' | 'warn'; code: string; path: string; message: string; fix?: string }
export class DocError extends Error {
  issues: Issue[];
  constructor(issues: Issue[]) { super(issues.map((i) => `${i.path || '(document)'}: ${i.message}${i.fix ? ` ${i.fix}` : ''}`).join('\n')); this.issues = issues; }
}
