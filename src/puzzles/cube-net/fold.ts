// Faux-3D folding of a flat net: every square is rotated about the edge it shares with its parent, then
// projected with a plain orthographic view. Pure maths, used by the board and by the test.
export type Cell = [number, number];
export type V3 = [number, number, number];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

/** Rodrigues rotation of point p about the line through h with unit direction u. */
function rotate(p: V3, h: V3, u: V3, ang: number): V3 {
  const v = sub(p, h);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const r = add(add(scale(v, c), scale(cross(u, v), s)), scale(u, dot(u, v) * (1 - c)));
  return add(h, r);
}

export interface Hinge {
  h: V3;
  u: V3;
}

/** Spanning tree of the net rooted at `root`: for each cell the chain of hinges from the root. */
export function hingeChains(cells: Cell[], root: number): Hinge[][] {
  const at = new Map(cells.map((c, i) => [`${c[0]},${c[1]}`, i]));
  const chains: (Hinge[] | undefined)[] = cells.map(() => undefined);
  chains[root] = [];
  const queue = [root];
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const j = at.get(`${cells[i][0] + dx},${cells[i][1] + dy}`);
      if (j === undefined || chains[j]) continue;
      const h: V3 = [cells[i][0] + 0.5 + dx / 2 + 0.0, cells[i][1] + 0.5 + dy / 2, 0];
      // The child folds away from the viewer (+z), so the printed side stays on the outside.
      const u: V3 = cross([dx, dy, 0], [0, 0, 1]);
      chains[j] = [...chains[i]!, { h, u }];
      queue.push(j);
    }
  }
  return chains.map((c) => c ?? []);
}

export interface FoldedFace {
  /** The four corners in 3D (before the view rotation). */
  corners: V3[];
}

/** 3D corners of every square when the net is folded by `f` (0 = flat, 1 = closed cube). */
export function foldCorners(cells: Cell[], f: number, root = 0): V3[][] {
  const chains = hingeChains(cells, root);
  const ang = f * (Math.PI / 2);
  return cells.map(([x, y], i) => {
    const base: V3[] = [[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]];
    return base.map((pt) => {
      let p = pt;
      for (let k = chains[i].length - 1; k >= 0; k--) p = rotate(p, chains[i][k].h, chains[i][k].u, ang);
      return p;
    });
  });
}

export const centroid = (cs: V3[]): V3 => scale(cs.reduce((a, c) => add(a, c), [0, 0, 0] as V3), 1 / cs.length);
export const normal = (cs: V3[]): V3 => cross(sub(cs[1], cs[0]), sub(cs[3], cs[0]));

export interface ViewFace {
  index: number;
  /** Screen corners, same order as the flat square. */
  poly: [number, number][];
  /** Larger = farther from the viewer. */
  depth: number;
  /** 0.55..1 brightness from the light direction. */
  shade: number;
}

/** Projects the folded net. Returns faces far-to-near plus the fitted bounds (in unscaled units). */
export function viewNet(cells: Cell[], f: number, view: { pitch: number; yaw: number }, root = 0): ViewFace[] {
  const faces = foldCorners(cells, f, root);
  const [rx, ry] = cells[root];
  // Pivot: the middle of the flat net at f = 0, the middle of the cube at f = 1.
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const flatMid: V3 = [(Math.min(...xs) + Math.max(...xs) + 1) / 2, (Math.min(...ys) + Math.max(...ys) + 1) / 2, 0];
  const cubeMid: V3 = [rx + 0.5, ry + 0.5, 0.5];
  const pivot = add(scale(flatMid, 1 - f), scale(cubeMid, f));
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  const tf = (p: V3): V3 => {
    const q = sub(p, pivot);
    const a: V3 = [q[0] * cy + q[2] * sy, q[1], -q[0] * sy + q[2] * cy]; // yaw about y
    return [a[0], a[1] * cp - a[2] * sp, a[1] * sp + a[2] * cp]; // pitch about x
  };
  const light: V3 = [-0.4, -0.6, -0.7];
  const out = faces.map((cs, index) => {
    const v = cs.map(tf);
    const c = centroid(v);
    const n = normal(v);
    const len = Math.hypot(...n) || 1;
    const lit = Math.abs(dot(scale(n, 1 / len), scale(light, 1 / Math.hypot(...light))));
    return { index, poly: v.map((q) => [q[0], q[1]] as [number, number]), depth: c[2], shade: 0.58 + 0.42 * lit };
  });
  return out.sort((a, b) => b.depth - a.depth);
}
