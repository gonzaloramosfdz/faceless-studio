import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

type R = ReturnType<typeof rng>;
export type Cell = [number, number];

/** The 11 ways to unfold a cube, one picture of each (X = square). */
export const NETS = [
  ['X...', 'XXXX', 'X...'],
  ['X...', 'XXXX', '.X..'],
  ['X...', 'XXXX', '..X.'],
  ['X...', 'XXXX', '...X'],
  ['.X..', 'XXXX', '.X..'],
  ['.X..', 'XXXX', '..X.'],
  ['XX..', '.XXX', '.X..'],
  ['XX..', '.XXX', '..X.'],
  ['XX..', '.XXX', '...X'],
  ['XX..', '.XX.', '..XX'],
  ['XXX..', '..XXX'],
].map((rows) => rows.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === 'X' ? [[x, y] as Cell] : []))));

/** One of the 8 rotations / mirrors, then shifted so the shape starts at 0,0. */
export function orient(cells: Cell[], k: number): Cell[] {
  const t = cells.map(([x, y]) => {
    let [a, b] = k & 4 ? [y, x] : [x, y];
    if (k & 1) a = -a;
    if (k & 2) b = -b;
    return [a, b] as Cell;
  });
  const mx = Math.min(...t.map((c) => c[0]));
  const my = Math.min(...t.map((c) => c[1]));
  return t.map(([a, b]) => [a - mx, b - my] as Cell).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
}
export const canon = (cells: Cell[]) =>
  Array.from({ length: 8 }, (_, k) => orient(cells, k).map((c) => c.join('.')).join(',')).sort()[0];
const wide = (cells: Cell[]) => Math.max(...cells.map((c) => c[0])) >= Math.max(...cells.map((c) => c[1]));

export interface Rolled {
  /** Cube face (0..5) that lands on each square when the cube is rolled over the net. Opposite faces are 2k, 2k+1. */
  faces: number[];
  /** Number of shared edges; a cube net has exactly 5 (a tree). */
  edges: number;
  valid: boolean;
}

/** Folding by code: roll a cube over the net, square to square. It folds when all 6 faces touch down exactly once. */
export function roll(cells: Cell[]): Rolled {
  const at = new Map(cells.map((c, i) => [`${c[0]},${c[1]}`, i]));
  type S = { b: number; t: number; n: number; s: number; e: number; w: number };
  const state: (S | undefined)[] = cells.map(() => undefined);
  state[0] = { b: 0, t: 1, n: 2, s: 3, e: 4, w: 5 };
  const queue = [0];
  let edges = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const o = state[i]!;
    const moves: [number, number, S][] = [
      [1, 0, { ...o, b: o.e, e: o.t, t: o.w, w: o.b }],
      [-1, 0, { ...o, b: o.w, w: o.t, t: o.e, e: o.b }],
      [0, 1, { ...o, b: o.s, s: o.t, t: o.n, n: o.b }],
      [0, -1, { ...o, b: o.n, n: o.t, t: o.s, s: o.b }],
    ];
    for (const [dx, dy, next] of moves) {
      const j = at.get(`${cells[i][0] + dx},${cells[i][1] + dy}`);
      if (j === undefined) continue;
      edges++;
      if (!state[j]) {
        state[j] = next;
        queue.push(j);
      }
    }
  }
  edges /= 2;
  if (state.some((s) => !s)) return { faces: cells.map(() => -1), edges, valid: false };
  const faces = state.map((s) => s!.b);
  return { faces, edges, valid: edges === 5 && new Set(faces).size === 6 };
}

export interface NetShape {
  cells: Cell[];
  faces: number[];
  valid: boolean;
  /** Squares to mark red on the reveal: they pile onto another square or sit in a 2x2 block. */
  bad: number[];
}

function shape(cells: Cell[]): NetShape {
  const r = roll(cells);
  const bad: number[] = [];
  if (!r.valid) {
    const has = new Set(cells.map((c) => c.join('.')));
    cells.forEach((c, i) => {
      const block = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([ox, oy]) =>
        [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => has.has(`${c[0] + ox + a}.${c[1] + oy + b}`)),
      );
      const twin = r.faces.some((f, j) => j !== i && f === r.faces[i]);
      if (block || (r.edges === 5 && twin)) bad.push(i);
    });
  }
  return { cells, faces: r.faces, valid: r.valid, bad };
}

function randomNet(r: R): NetShape {
  const base = r.pick(NETS);
  let cells = orient(base, r.int(0, 7));
  if (!wide(cells)) cells = orient(cells, 4);
  return shape(cells);
}

/** A six-square shape that does not fold. */
function randomNonNet(r: R): NetShape {
  for (;;) {
    const cells: Cell[] = [[0, 0]];
    while (cells.length < 6) {
      const [x, y] = r.pick(cells);
      const [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      if (!cells.some((c) => c[0] === x + dx && c[1] === y + dy)) cells.push([x + dx, y + dy]);
    }
    let o = orient(cells, r.int(0, 7));
    if (!wide(o)) o = orient(o, 4);
    const w = Math.max(...o.map((c) => c[0])) + 1;
    const h = Math.max(...o.map((c) => c[1])) + 1;
    if (w > 5 || h > 3) continue;
    const s = shape(o);
    if (s.valid) continue;
    // Only shapes whose squares pile onto each other when folded, so the animation shows the clash.
    if (roll(o).edges !== 5 || s.bad.length === 0) continue;
    return s;
  }
}

export const COLOURS = ['#ef4444', '#3b82f6', '#22c55e', '#f97316', '#a855f7', '#facc15'];
export const COLOUR_NAMES = ['Red', 'Blue', 'Green', 'Orange', 'Purple', 'Yellow'];

export interface CubeNetParams {
  variant: 'which-net' | 'odd-net' | 'opposite';
  nets: NetShape[];
  /** Which net is folded in the reveal. */
  target: number;
  /** opposite only: colour index per square of the target, the star square, and the square opposite it. */
  cellColours: number[];
  starCell: number;
  oppositeCell: number;
  fact: string;
}

function trio(r: R, validCount: 1 | 2): { nets: NetShape[]; answer: number } {
  for (;;) {
    const answer = r.int(0, 2);
    const odd = validCount === 1;
    const nets: NetShape[] = [];
    for (let i = 0; i < 3; i++) nets.push((i === answer) === odd ? randomNet(r) : randomNonNet(r));
    if (new Set(nets.map((n) => canon(n.cells))).size === 3) return { nets, answer };
  }
}

const none = { cellColours: [] as number[], starCell: -1, oppositeCell: -1 };

function generate(seed: number): Puzzle<CubeNetParams> {
  const r = rng(seed);
  const variant = r.pick<CubeNetParams['variant']>(['which-net', 'odd-net', 'opposite']);
  const sig = (n: NetShape) => n.cells.map((c) => c.join('')).join('');
  if (variant === 'opposite') {
    const net = randomNet(r);
    const colourOf = r.shuffle([0, 1, 2, 3, 4]).concat([5]); // yellow (5) is last, then moved onto the star
    const star = r.int(0, 5);
    const cellColours = net.cells.map((_, i) => (i === star ? 5 : colourOf[i < star ? i : i - 1]));
    const opp = net.faces.findIndex((f) => f === (net.faces[star] ^ 1));
    const right = cellColours[opp];
    const wrong = r.shuffle(cellColours.filter((_, i) => i !== star && i !== opp)).slice(0, 2);
    const options = r.shuffle([right, ...wrong]).map((c) => COLOUR_NAMES[c]);
    return {
      family: 'cube-net',
      seed,
      key: `cube-net:opposite:${sig(net)}:${star}:${cellColours.join('')}`,
      label: 'Opposite the star?',
      question: 'This flat pattern folds into a cube. One face has a star. Which colour ends up on the face opposite the star?',
      options,
      answerIndex: options.indexOf(COLOUR_NAMES[right]),
      answer: COLOUR_NAMES[right],
      thinkSeconds: 8,
      stepCount: 3,
      params: { variant, nets: [net], target: 0, cellColours, starCell: star, oppositeCell: opp, fact: `${COLOUR_NAMES[right]} faces the star` },
    };
  }
  const odd = variant === 'odd-net';
  const { nets, answer } = trio(r, odd ? 2 : 1);
  return {
    family: 'cube-net',
    seed,
    key: `cube-net:${variant}:${nets.map(sig).join('|')}`,
    label: odd ? 'Which does not fold?' : 'Which folds into a cube?',
    question: odd
      ? 'Three flat patterns of six squares. Two of them fold into a cube. Which one cannot?'
      : 'Three flat patterns of six squares. Only one of them folds into a cube. Which one?',
    options: ['A', 'B', 'C'],
    answerIndex: answer,
    answer: 'ABC'[answer],
    thinkSeconds: 8,
    stepCount: 3,
    params: {
      variant,
      nets,
      target: answer,
      ...none,
      fact: odd ? `${'ABC'[answer]}: two squares land on one face` : `Only ${'ABC'[answer]} makes six different faces`,
    },
  };
}

function narrate(p: Puzzle<CubeNetParams>): Line[] {
  const { variant } = p.params;
  const L = p.answer;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch it fold.' };
  const end = 'Follow for a new puzzle every day.';
  if (variant === 'which-net') {
    return [
      { id: 'h1', kind: 'hook', text: 'Here are three flat patterns made of six squares, marked A, B and C. Only one of them folds into a cube.' },
      { id: 'h2', kind: 'hook', text: 'Which one is a real cube net?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `Pattern ${L} folds into a perfect cube.` },
      { id: 's2', kind: 'step', step: 2, text: 'In the other two, some squares would land on top of each other, and a side of the cube would be left open.' },
      { id: 'f1', kind: 'final', text: `A row of four squares wraps around the cube, and one square on each side caps it. ${end}` },
    ];
  }
  if (variant === 'odd-net') {
    return [
      { id: 'h1', kind: 'hook', text: 'Three flat patterns of six squares, marked A, B and C. Two of them fold into a cube.' },
      { id: 'h2', kind: 'hook', text: 'Which one can not be folded into a cube?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `Pattern ${L} is the one that fails.` },
      { id: 's2', kind: 'step', step: 2, text: 'Two of its squares would land on the same face of the cube, so another face is left empty.' },
      { id: 'f1', kind: 'final', text: `Folding in your head is hard, so look for squares that would overlap. ${end}` },
    ];
  }
  return [
    { id: 'h1', kind: 'hook', text: 'This flat pattern folds into a cube. One of its faces carries a star, and every face has its own colour.' },
    { id: 'h2', kind: 'hook', text: 'Which colour ends up on the face opposite the star?' },
    run,
    { id: 's1', kind: 'step', step: 1, text: `${L} is on the opposite side from the star.` },
    { id: 's2', kind: 'step', step: 2, text: `As the squares wrap around, the ${L.toLowerCase()} face swings round to the far side. Opposite faces never share an edge.` },
    { id: 'f1', kind: 'final', text: `In a row of three squares, the first and the last end up on opposite sides. ${end}` },
  ];
}

export const cubeNet: Family<CubeNetParams> = { id: 'cube-net', generate, narrate };
