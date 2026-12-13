import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type CountVariant = 'triangles-fan' | 'triangles-square' | 'squares-grid' | 'rectangles-grid';
export type Pt = [number, number];
export interface CountParams {
  variant: CountVariant;
  /** Drawn line segments [x1, y1, x2, y2] in figure units. */
  lines: [number, number, number, number][];
  /** Every shape found, as corner lists in drawing order, smallest first. */
  shapes: Pt[][];
  total: number;
  what: 'triangle' | 'square' | 'rectangle';
  /** Grid size (grid variants), used for the explanation. */
  cols: number;
  rows: number;
  fact: string;
}

// ---- exact rational geometry (so intersections never suffer rounding) ----
type Q = [number, number];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const q = (n: number, d = 1): Q => {
  const g = gcd(n, d) || 1;
  return d < 0 ? [-n / g, -d / g] : [n / g, d / g];
};
const add = (a: Q, b: Q) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a: Q, b: Q) => q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a: Q, b: Q) => q(a[0] * b[0], a[1] * b[1]);
const div = (a: Q, b: Q) => q(a[0] * b[1], a[1] * b[0]);
const isZero = (a: Q) => a[0] === 0;
const cmp = (a: Q, b: Q) => Math.sign(a[0] * b[1] - b[0] * a[1]);
const num = (a: Q) => a[0] / a[1];
type P = [Q, Q];
type L = [P, P];
const pt = (x: number, y: number): P => [q(x), q(y)];
const line = (x1: number, y1: number, x2: number, y2: number): L => [pt(x1, y1), pt(x2, y2)];
const cross = (o: P, a: P, b: P) => sub(mul(sub(a[0], o[0]), sub(b[1], o[1])), mul(sub(a[1], o[1]), sub(b[0], o[0])));
const same = (a: P, b: P) => cmp(a[0], b[0]) === 0 && cmp(a[1], b[1]) === 0;
const pkey = (a: P) => `${a[0][0]}/${a[0][1]},${a[1][0]}/${a[1][1]}`;
const onSeg = (p: P, l: L) => {
  if (!isZero(cross(l[0], l[1], p))) return false;
  for (const k of [0, 1] as const) {
    const lo = cmp(l[0][k], l[1][k]) <= 0 ? l[0][k] : l[1][k];
    const hi = cmp(l[0][k], l[1][k]) <= 0 ? l[1][k] : l[0][k];
    if (cmp(p[k], lo) < 0 || cmp(p[k], hi) > 0) return false;
  }
  return true;
};
function meet(a: L, b: L): P | null {
  const d1: P = [sub(a[1][0], a[0][0]), sub(a[1][1], a[0][1])];
  const d2: P = [sub(b[1][0], b[0][0]), sub(b[1][1], b[0][1])];
  const den = sub(mul(d1[0], d2[1]), mul(d1[1], d2[0]));
  if (isZero(den)) return null;
  const w: P = [sub(b[0][0], a[0][0]), sub(b[0][1], a[0][1])];
  const t = div(sub(mul(w[0], d2[1]), mul(w[1], d2[0])), den);
  const p: P = [add(a[0][0], mul(t, d1[0])), add(a[0][1], mul(t, d1[1]))];
  return onSeg(p, a) && onSeg(p, b) ? p : null;
}

/** Brute force over vertex sets: every triangle (3 vertices pairwise joined by drawn lines) or rectangle (4 vertices, 4 drawn sides). */
export function findShapes(lines: L[], kind: 'triangle' | 'square' | 'rectangle'): P[][] {
  const seen = new Map<string, P>();
  const add1 = (p: P) => seen.set(pkey(p), p);
  for (const l of lines) l.forEach(add1);
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const m = meet(lines[i], lines[j]);
    if (m) add1(m);
  }
  const v = [...seen.values()];
  const n = v.length;
  const adj: boolean[][] = v.map((a) => v.map((b) => !same(a, b) && lines.some((l) => onSeg(a, l) && onSeg(b, l))));
  const out: P[][] = [];
  if (kind === 'triangle') {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (!adj[i][j]) continue;
      for (let k = j + 1; k < n; k++) if (adj[i][k] && adj[j][k] && !isZero(cross(v[i], v[j], v[k]))) out.push([v[i], v[j], v[k]]);
    }
    return out;
  }
  const sum = (a: P, b: P): P => [add(a[0], b[0]), add(a[1], b[1])];
  const d2 = (a: P, b: P) => add(mul(sub(a[0], b[0]), sub(a[0], b[0])), mul(sub(a[1], b[1]), sub(a[1], b[1])));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
    const idx = [i, j, k, l];
    for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]]) {
      const [A, B, C, D] = [idx[a], idx[b], idx[c], idx[d]];
      const s1 = sum(v[A], v[B]);
      const s2 = sum(v[C], v[D]);
      if (cmp(s1[0], s2[0]) !== 0 || cmp(s1[1], s2[1]) !== 0 || cmp(d2(v[A], v[B]), d2(v[C], v[D])) !== 0) continue;
      // Diagonals A-B and C-D; sides join A or B to C or D.
      if (!(adj[A][C] && adj[C][B] && adj[B][D] && adj[D][A])) continue;
      if (kind === 'square') {
        const dot = add(mul(sub(v[B][0], v[A][0]), sub(v[D][0], v[C][0])), mul(sub(v[B][1], v[A][1]), sub(v[D][1], v[C][1])));
        if (!isZero(dot)) continue;
      }
      out.push([v[A], v[C], v[B], v[D]]);
    }
  }
  return out;
}

const area = (s: Pt[]) => Math.abs(s.reduce((acc, p, i) => acc + p[0] * s[(i + 1) % s.length][1] - s[(i + 1) % s.length][0] * p[1], 0)) / 2;

// ---- figures ----
type R = ReturnType<typeof rng>;
const MAX = 40;

function fan(r: R): { lines: L[]; desc: string } {
  const m = 6, H = 10;
  const k = r.int(2, 4), j = r.int(0, 2);
  const xs = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).slice(0, k);
  const ys = r.shuffle([2, 3, 4, 5, 6, 7, 8]).slice(0, j);
  const lines: L[] = [line(0, 0, 2 * m, 0), line(0, 0, m, H), line(2 * m, 0, m, H)];
  for (const x of xs) lines.push(line(m, H, x, 0));
  for (const y of ys) lines.push([[q(y * m, H), q(y)], [q(2 * m * H - y * m, H), q(y)]]);
  const desc = `a triangle with ${k} lines running from the top corner to the base${j ? `, cut by ${j === 1 ? 'one line' : 'two lines'} across` : ''}`;
  return { lines, desc };
}

function squareFig(r: R) {
  const n = r.pick([1, 2, 2, 3]);
  const one = n > 1 && r.next() < 0.3;
  const lines: L[] = [];
  for (let i = 0; i <= n; i++) lines.push(line(0, i, n, i), line(i, 0, i, n));
  lines.push(line(0, 0, n, n));
  if (!one) lines.push(line(n, 0, 0, n));
  const desc = `a square ${n === 1 ? '' : `split into a ${n} by ${n} grid `}with ${one ? 'one diagonal' : 'both diagonals'}`.replace('  ', ' ');
  return { lines, desc };
}

function grid(a: number, b: number): L[] {
  const lines: L[] = [];
  for (let i = 0; i <= a; i++) lines.push(line(i, 0, i, b));
  for (let j = 0; j <= b; j++) lines.push(line(0, j, a, j));
  return lines;
}

const numWord = (n: number) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][n] ?? String(n);

function generate(seed: number): Puzzle<CountParams> {
  const r = rng(seed);
  for (let attempt = 0; ; attempt++) {
    const variant = r.pick<CountVariant>(['triangles-fan', 'triangles-square', 'squares-grid', 'rectangles-grid']);
    let lines: L[], desc: string, kind: 'triangle' | 'square' | 'rectangle', cols = 0, rows = 0, id: string, naive = 0;
    if (variant === 'triangles-fan') {
      ({ lines, desc } = fan(r));
      kind = 'triangle';
      id = lines.slice(3).map((l) => `${l[0][0]}${l[0][1]}${l[1][0]}${l[1][1]}`.replace(/,/g, '')).join('');
    } else if (variant === 'triangles-square') {
      ({ lines, desc } = squareFig(r));
      kind = 'triangle';
      id = String(lines.length);
    } else if (variant === 'squares-grid') {
      cols = r.int(3, 4);
      rows = r.int(3, 5);
      lines = grid(cols, rows);
      desc = `a grid of ${numWord(cols)} columns and ${numWord(rows)} rows`;
      kind = 'square';
      id = `${cols}x${rows}`;
      naive = cols * rows;
    } else {
      cols = r.int(2, 3);
      rows = r.int(2, 4);
      lines = grid(cols, rows);
      desc = `a grid of ${numWord(cols)} columns and ${numWord(rows)} rows`;
      kind = 'rectangle';
      id = `${cols}x${rows}`;
      naive = cols * rows;
    }
    const found = findShapes(lines, kind);
    if (found.length < 4 || found.length > MAX) {
      if (attempt > 30) throw new Error('count-shapes: no figure in range');
      continue;
    }
    const total = found.length;
    const shapes = found
      .map((s) => s.map((p) => [num(p[0]), num(p[1])] as Pt))
      .sort((x, y) => area(x) - area(y) || x[0][1] - y[0][1] || x[0][0] - y[0][0]);
    const wrong = new Set<number>();
    if (naive && naive !== total) wrong.add(naive);
    const near = r.shuffle([-3, -2, -1, 1, 2, 3]).map((d) => total + d).filter((x) => x > 0 && x !== naive);
    for (const x of near) if (wrong.size < 2) wrong.add(x);
    const options = r.shuffle([total, ...wrong].map(String));
    const plural = kind === 'triangle' ? 'triangles' : kind === 'square' ? 'squares' : 'rectangles';
    const extra = kind === 'rectangle' ? ' Squares count as rectangles.' : '';
    return {
      family: 'count-shapes',
      seed,
      key: `count-shapes:${variant}:${id}`,
      label: `How many ${plural}?`,
      question: `This figure is ${desc}. How many ${plural} of any size can you find?${extra}`,
      options,
      answerIndex: options.indexOf(String(total)),
      answer: String(total),
      thinkSeconds: 8,
      stepCount: 3,
      params: {
        variant,
        lines: lines.map((l) => [num(l[0][0]), num(l[0][1]), num(l[1][0]), num(l[1][1])] as [number, number, number, number]),
        shapes,
        total,
        what: kind,
        cols,
        rows,
        fact: `${total} ${plural} in all`,
      },
    };
  }
}

function narrate(p: Puzzle<CountParams>): Line[] {
  const { variant, total, cols, rows, what } = p.params;
  const plural = what === 'triangle' ? 'triangles' : what === 'square' ? 'squares' : 'rectangles';
  const desc = p.question.replace(/^This figure is /, '').replace(/\. How many.*$/, '');
  let why: string;
  if (variant === 'squares-grid') {
    const sizes = Array.from({ length: Math.min(cols, rows) }, (_, i) => (cols - i) * (rows - i));
    why = `Count every size: ${sizes.map((c, i) => `${c} of size ${i + 1}`).join(', ')}. That adds up to ${total}.`;
  } else if (variant === 'rectangles-grid') {
    why = `A rectangle is two of the ${cols + 1} vertical lines and two of the ${rows + 1} horizontal lines. That is ${(cols + 1) * cols / 2} times ${(rows + 1) * rows / 2}, which makes ${total}.`;
  } else {
    why = 'The small ones are easy to see. The rest are bigger triangles made of several pieces, and those are the ones people miss.';
  }
  return [
    { id: 'h1', kind: 'hook', text: `Look at this figure. It is ${desc}.` },
    { id: 'h2', kind: 'hook', text: `How many ${plural} of any size can you count?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch me count them.' },
    { id: 's1', kind: 'step', step: 1, text: `There are ${total} ${plural}.` },
    { id: 's2', kind: 'step', step: 2, text: why },
    { id: 'f1', kind: 'final', text: 'Counting only the small ones is the classic mistake. Follow for a new puzzle every day.' },
  ];
}

export const countShapes: Family<CountParams> = { id: 'count-shapes', generate, narrate };
