import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

type R = ReturnType<typeof rng>;
export type Cell = [number, number];
export type Side = 'N' | 'S' | 'E' | 'W' | 'in';
export interface Pt {
  label: 'A' | 'B' | 'C';
  x: number;
  y: number;
  side: Side;
}
export type MazeVariant = 'entrance' | 'exit' | 'key' | 'shortest';

export interface MazeParams {
  variant: MazeVariant;
  w: number;
  h: number;
  /** right[y][x]: open passage between (x,y) and (x+1,y). */
  right: boolean[][];
  /** down[y][x]: open passage between (x,y) and (x,y+1). */
  down: boolean[][];
  /** The three labelled points (entrances, exits or keys). */
  pts: Pt[];
  /** The single point they all relate to (the exit, the start, or the start). */
  anchor: { x: number; y: number; side: Side };
  /** What each runner does in the reveal, cell by cell. */
  walks: Cell[][];
  /** Cells where a runner is stopped (dead end or wall); they flash red. */
  flash: Cell[][];
  /** Steps along the route for each point, or -1 when it cannot reach the anchor. */
  lengths: number[];
  fact: string;
}

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

class Grid {
  right: boolean[][];
  down: boolean[][];
  constructor(public w: number, public h: number) {
    this.right = Array.from({ length: h }, () => Array(w).fill(false));
    this.down = Array.from({ length: h }, () => Array(w).fill(false));
  }
  open(x: number, y: number, nx: number, ny: number): boolean {
    if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) return false;
    if (ny === y) return this.right[y][Math.min(x, nx)];
    return this.down[Math.min(y, ny)][x];
  }
  set(x: number, y: number, nx: number, ny: number, v: boolean) {
    if (ny === y) this.right[y][Math.min(x, nx)] = v;
    else this.down[Math.min(y, ny)][x] = v;
  }
  neighbours(x: number, y: number): Cell[] {
    const out: Cell[] = [];
    for (const [dx, dy] of DIRS) if (this.open(x, y, x + dx, y + dy)) out.push([x + dx, y + dy]);
    return out;
  }
}

function carve(w: number, h: number, r: R): Grid {
  const g = new Grid(w, h);
  const seen = new Set<number>();
  const stack: Cell[] = [[r.int(0, w - 1), r.int(0, h - 1)]];
  seen.add(stack[0][1] * w + stack[0][0]);
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.map(([dx, dy]) => [x + dx, y + dy] as Cell).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < w && ny < h && !seen.has(ny * w + nx));
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, ny] = r.pick(options);
    g.set(x, y, nx, ny, true);
    seen.add(ny * w + nx);
    stack.push([nx, ny]);
  }
  return g;
}

/** Breadth-first route from a to b, or null. */
function route(g: Grid, a: Cell, b: Cell): Cell[] | null {
  const prev = new Map<number, number>();
  const key = (c: Cell) => c[1] * g.w + c[0];
  prev.set(key(a), -1);
  const queue: Cell[] = [a];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (c[0] === b[0] && c[1] === b[1]) break;
    for (const n of g.neighbours(c[0], c[1])) {
      if (!prev.has(key(n))) {
        prev.set(key(n), key(c));
        queue.push(n);
      }
    }
  }
  if (!prev.has(key(b))) return null;
  const out: Cell[] = [];
  for (let k = key(b); k !== -1; k = prev.get(k)!) out.unshift([k % g.w, Math.floor(k / g.w)]);
  return out;
}

/** Walk that visits every cell of the region around `start`, returning after each branch. */
function tour(g: Grid, start: Cell): Cell[] {
  const seen = new Set<number>([start[1] * g.w + start[0]]);
  const out: Cell[] = [start];
  const go = (c: Cell) => {
    for (const n of g.neighbours(c[0], c[1])) {
      const k = n[1] * g.w + n[0];
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(n);
      go(n);
      out.push(c);
    }
  };
  go(start);
  return out;
}

const border = (w: number, h: number): Cell[] => {
  const out: Cell[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x === 0 || y === 0 || x === w - 1 || y === h - 1) out.push([x, y]);
  return out;
};
const sidesOf = (x: number, y: number, w: number, h: number): Side[] => {
  const s: Side[] = [];
  if (y === 0) s.push('N');
  if (y === h - 1) s.push('S');
  if (x === 0) s.push('W');
  if (x === w - 1) s.push('E');
  return s;
};
const dist = (a: Cell, b: Cell) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

function build(variant: MazeVariant, r: R): { params: MazeParams; answerIndex: number } {
  for (let attempt = 0; attempt < 600; attempt++) {
    const n = variant === 'shortest' ? r.pick([7, 8]) : r.pick([6, 7, 7, 8]);
    const g = carve(n, n, r);
    const onBorder = variant !== 'key';
    const pool = onBorder ? border(n, n) : Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)] as Cell);
    const anchorCell = r.pick(pool);
    const picked: Cell[] = [];
    for (const c of r.shuffle(pool)) {
      if (dist(c, anchorCell) < 4) continue;
      if (picked.some((p) => dist(p, c) < 3)) continue;
      picked.push(c);
      if (picked.length === 3) break;
    }
    if (picked.length < 3) continue;
    const sideFor = (c: Cell): Side => (onBorder ? r.pick(sidesOf(c[0], c[1], n, n)) : 'in');
    const pts: Pt[] = picked.map((c, i) => ({ label: 'ABC'[i] as 'A' | 'B' | 'C', x: c[0], y: c[1], side: sideFor(c) }));
    const anchor = { x: anchorCell[0], y: anchorCell[1], side: sideFor(anchorCell) };
    const tree = route.bind(null, g);
    const treePaths = pts.map((p) => tree([p.x, p.y], anchorCell)!);
    const lengths = treePaths.map((p) => p.length - 1);
    if (Math.min(...lengths) < 4) continue;

    if (variant === 'shortest') {
      const sorted = [...lengths].sort((a, b) => a - b);
      if (sorted[1] < sorted[0] * 1.15 || sorted[0] < 6) continue;
      return {
        answerIndex: lengths.indexOf(sorted[0]),
        params: {
          variant, w: n, h: n, right: g.right, down: g.down, pts, anchor,
          walks: treePaths, flash: [[], [], []], lengths,
          fact: `Shortest: ${sorted[0]} steps. The others: ${sorted[1]} and ${sorted[2]}`,
        },
      };
    }

    const right = r.int(0, 2);
    const keep = new Set<string>();
    const ek = (a: Cell, b: Cell) => (a[1] < b[1] || (a[1] === b[1] && a[0] < b[0]) ? `${a}|${b}` : `${b}|${a}`);
    treePaths[right].forEach((c, i, arr) => i && keep.add(ek(arr[i - 1], c)));
    const original = treePaths.map((p) => p.map((c) => [...c] as Cell));
    let ok = true;
    for (let i = 0; i < 3 && ok; i++) {
      if (i === right) continue;
      const path = route(g, [pts[i].x, pts[i].y], anchorCell);
      if (!path) continue;
      const edges = path.slice(1).map((c, k) => [path[k], c] as [Cell, Cell]).filter(([a, b]) => !keep.has(ek(a, b)));
      const reach = variant === 'exit' ? edges.length : Math.max(1, Math.ceil(edges.length * 0.7));
      const cands = edges.slice(0, reach);
      if (!cands.length) {
        ok = false;
        break;
      }
      const [a, b] = r.pick(cands);
      g.set(a[0], a[1], b[0], b[1], false);
    }
    if (!ok) continue;
    const reaches = pts.map((p) => !!route(g, [p.x, p.y], anchorCell));
    if (reaches.filter(Boolean).length !== 1 || !reaches[right]) continue;

    const walks: Cell[][] = [];
    const flash: Cell[][] = [];
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      if (variant === 'exit') {
        // One start, three exits: the runner heads for its exit along the old route and stops at the wall.
        const fromStart = [...original[i]].reverse();
        const w: Cell[] = [fromStart[0]];
        for (let k = 1; k < fromStart.length; k++) {
          if (!g.open(fromStart[k - 1][0], fromStart[k - 1][1], fromStart[k][0], fromStart[k][1])) break;
          w.push(fromStart[k]);
        }
        walks.push(w);
        flash.push(i === right ? [] : [w[w.length - 1]]);
      } else if (i === right) {
        walks.push(route(g, [p.x, p.y], anchorCell)!);
        flash.push([]);
      } else {
        const t = tour(g, [p.x, p.y]);
        walks.push(t);
        const seenLeaf = new Set<number>();
        const leaves: Cell[] = [];
        for (const c of t.slice(1)) {
          const k = c[1] * n + c[0];
          if (g.neighbours(c[0], c[1]).length === 1 && !seenLeaf.has(k)) {
            seenLeaf.add(k);
            leaves.push(c);
          }
        }
        flash.push(leaves);
      }
    }
    if (variant === 'exit') {
      if (walks.some((w, i) => i !== right && w.length < 3)) continue;
    } else if (walks.some((w, i) => i !== right && (w.length < 5 || w.length > 70))) continue;
    const finalLengths = pts.map((_, i) => (i === right ? lengths[i] : -1));
    return {
      answerIndex: right,
      params: {
        variant, w: n, h: n, right: g.right, down: g.down, pts, anchor,
        walks, flash, lengths: finalLengths,
        fact: `Only ${pts[right].label} connects: ${lengths[right]} steps`,
      },
    };
  }
  throw new Error(`maze: no ${variant} puzzle found`);
}

const TEXT: Record<MazeVariant, { label: string; question: (c: number) => string }> = {
  entrance: {
    label: 'Which entrance?',
    question: () => 'Three entrances, A, B and C, lead into this maze. Only one of them connects to the exit star. Which one?',
  },
  exit: {
    label: 'Which exit?',
    question: () => 'You start at the green dot. Three exits are marked A, B and C, but only one is really reachable. Which one?',
  },
  key: {
    label: 'Which key?',
    question: () => 'You start at the green dot. Keys A, B and C are lying in the maze, but only one can be reached. Which key?',
  },
  shortest: {
    label: 'Which is shortest?',
    question: () => 'All three entrances, A, B and C, connect to the exit star. Which entrance has the shortest route?',
  },
};

function generate(seed: number): Puzzle<MazeParams> {
  const r = rng(seed);
  const variant = r.pick<MazeVariant>(['entrance', 'exit', 'key', 'shortest']);
  const { params, answerIndex } = build(variant, r);
  const sig = (params.right.flat().concat(params.down.flat())).map((b) => (b ? 1 : 0)).join('');
  let hash = 0;
  for (const ch of sig) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  const where = params.pts.map((p) => `${p.x}.${p.y}`).join('-');
  return {
    family: 'maze',
    seed,
    key: `maze:${variant}:${params.w}:${hash.toString(36)}:${where}:${params.anchor.x}.${params.anchor.y}`,
    label: TEXT[variant].label,
    question: TEXT[variant].question(0),
    options: ['A', 'B', 'C'],
    answerIndex,
    answer: 'ABC'[answerIndex],
    thinkSeconds: 7,
    stepCount: 3,
    params,
  };
}

const number = (n: number) => (n === 1 ? 'one step' : `${n} steps`);

function narrate(p: Puzzle<MazeParams>): Line[] {
  const { variant, pts, lengths } = p.params;
  const L = pts[p.answerIndex!].label;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the runners.' };
  const end = 'Follow for a new puzzle every day.';
  const steps = number(lengths[p.answerIndex!]);
  if (variant === 'entrance') {
    return [
      { id: 'h1', kind: 'hook', text: 'Three entrances lead into this maze, marked A, B and C. Only one of them connects to the exit.' },
      { id: 'h2', kind: 'hook', text: 'Which entrance gets you out?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `Entrance ${L} reaches the exit, in ${steps}.` },
      { id: 's2', kind: 'step', step: 2, text: 'The other two runners search every corridor, hit dead ends, and never find the way out.' },
      { id: 'f1', kind: 'final', text: `Tracing back from the exit is often faster than guessing from the start. ${end}` },
    ];
  }
  if (variant === 'exit') {
    return [
      { id: 'h1', kind: 'hook', text: 'You start at the green dot. There are three exits, marked A, B and C, but only one of them can be reached.' },
      { id: 'h2', kind: 'hook', text: 'Which exit is the real one?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `Exit ${L} is reachable, in ${steps}.` },
      { id: 's2', kind: 'step', step: 2, text: 'The other two routes run straight into a wall. There is no gap, so they can never get through.' },
      { id: 'f1', kind: 'final', text: `A wall that blocks every route means a spot is cut off for good. ${end}` },
    ];
  }
  if (variant === 'key') {
    return [
      { id: 'h1', kind: 'hook', text: 'You start at the green dot. Three keys, A, B and C, lie in the maze, but only one of them can be reached.' },
      { id: 'h2', kind: 'hook', text: 'Which key can you actually grab?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `Key ${L} is reachable, in ${steps}.` },
      { id: 's2', kind: 'step', step: 2, text: 'The other two keys sit in sealed-off pockets. Walls surround them, so no path leads there.' },
      { id: 'f1', kind: 'final', text: `A key you can see is not always a key you can reach. ${end}` },
    ];
  }
  return [
    { id: 'h1', kind: 'hook', text: 'All three entrances, A, B and C, lead to the exit. But the routes are not equally long.' },
    { id: 'h2', kind: 'hook', text: 'Which entrance has the shortest route?' },
    run,
    { id: 's1', kind: 'step', step: 1, text: `Entrance ${L} wins, with just ${steps}.` },
    { id: 's2', kind: 'step', step: 2, text: 'The runners move at the same speed, so the shorter route arrives first. The others take many more turns.' },
    { id: 'f1', kind: 'final', text: `The straightest line on the page is not always the shortest path. ${end}` },
  ];
}

export const maze: Family<MazeParams> = { id: 'maze', generate, narrate };
