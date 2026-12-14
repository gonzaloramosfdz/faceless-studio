import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type JugVariant = 'measure' | 'split' | 'river';

export interface JugMove { kind: 'fill' | 'empty' | 'pour'; from: number; to: number; state: number[] }
export interface RiverState { far: number; boatFar: boolean }
export interface RiverMove { carry: number[]; toFar: boolean; state: RiverState }
export interface JugsParams {
  variant: JugVariant;
  /** Jugs: capacities, start levels, target litres, moves of one shortest solution. */
  caps: number[];
  start: number[];
  target: number;
  moves: JugMove[];
  /** River: item names, conflicts [eater, eaten], boat room (besides the farmer), moves of one shortest solution. */
  items: string[];
  eats: [number, number][];
  room: number;
  river: RiverMove[];
  steps: number;
  fact: string;
}

// ---------- water jugs ----------
const keyOf = (a: number[]) => a.join(',');

export function jugNeighbours(s: number[], caps: number[], allowFillEmpty: boolean): JugMove[] {
  const out: JugMove[] = [];
  const n = caps.length;
  if (allowFillEmpty) for (let i = 0; i < n; i++) {
    if (s[i] < caps[i]) out.push({ kind: 'fill', from: i, to: i, state: s.map((v, j) => (j === i ? caps[i] : v)) });
    if (s[i] > 0) out.push({ kind: 'empty', from: i, to: i, state: s.map((v, j) => (j === i ? 0 : v)) });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j || s[i] === 0 || s[j] === caps[j]) continue;
    const d = Math.min(s[i], caps[j] - s[j]);
    out.push({ kind: 'pour', from: i, to: j, state: s.map((v, k) => (k === i ? v - d : k === j ? v + d : v)) });
  }
  return out;
}

/** Breadth-first search; returns one shortest list of moves, or null. */
export function solveJugs(caps: number[], start: number[], target: number, allowFillEmpty: boolean): JugMove[] | null {
  const prev = new Map<string, { from: string; move: JugMove } | null>([[keyOf(start), null]]);
  let frontier = [start];
  const has = (s: number[]) => s.includes(target);
  if (has(start)) return [];
  while (frontier.length) {
    const next: number[][] = [];
    for (const s of frontier) {
      for (const m of jugNeighbours(s, caps, allowFillEmpty)) {
        const k = keyOf(m.state);
        if (prev.has(k)) continue;
        prev.set(k, { from: keyOf(s), move: m });
        if (has(m.state)) {
          const path: JugMove[] = [];
          let cur: string = k;
          for (;;) { const e = prev.get(cur); if (!e) break; path.push(e.move); cur = e.from; }
          return path.reverse();
        }
        next.push(m.state);
      }
    }
    frontier = next;
  }
  return null;
}

// ---------- river crossing ----------
const POOL = ['wolf', 'fox', 'dog', 'goat', 'hen', 'cat', 'cabbage', 'grain', 'mouse'];
const EATS: [string, string][] = [['wolf', 'goat'], ['wolf', 'hen'], ['fox', 'hen'], ['goat', 'cabbage'], ['hen', 'grain'], ['dog', 'cat'], ['cat', 'mouse'], ['mouse', 'grain'], ['fox', 'mouse']];

/** `far` is a bit mask of items on the far bank; the farmer sits on the boat's bank. */
export function solveRiver(n: number, eats: [number, number][], room: number): RiverMove[] | null {
  const full = (1 << n) - 1;
  const bad = (mask: number) => eats.some(([a, b]) => ((mask >> a) & 1) === 1 && ((mask >> b) & 1) === 1);
  const safe = (far: number, boatFar: boolean) => (boatFar ? !bad(~far & full) : !bad(far));
  const k = (far: number, b: boolean) => far * 2 + (b ? 1 : 0);
  const prev = new Map<number, { from: number; move: RiverMove } | null>([[0, null]]);
  let frontier: RiverState[] = [{ far: 0, boatFar: false }];
  while (frontier.length) {
    const next: RiverState[] = [];
    for (const s of frontier) {
      const bank = s.boatFar ? s.far : ~s.far & full;
      const cands: number[][] = [[]];
      for (let i = 0; i < n; i++) if ((bank >> i) & 1) cands.push([i]);
      if (room >= 2) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (((bank >> i) & 1) && ((bank >> j) & 1)) cands.push([i, j]);
      for (const carry of cands) {
        const toFar = !s.boatFar;
        let far = s.far;
        for (const i of carry) far ^= 1 << i;
        if (!safe(far, toFar)) continue;
        const key = k(far, toFar);
        if (prev.has(key)) continue;
        const move: RiverMove = { carry, toFar, state: { far, boatFar: toFar } };
        prev.set(key, { from: k(s.far, s.boatFar), move });
        if (far === full && toFar) {
          const path: RiverMove[] = [];
          let cur = key;
          for (;;) { const e = prev.get(cur); if (!e) break; path.push(e.move); cur = e.from; }
          return path.reverse();
        }
        next.push(move.state);
      }
    }
    frontier = next;
  }
  return null;
}

function numberOptions(r: ReturnType<typeof rng>, ans: number, deltas: number[]): number[] {
  for (let g = 0; g < 100; g++) {
    const d = r.shuffle(deltas.filter((x) => ans + x >= 1)).slice(0, 2);
    if (d.length === 2) return r.shuffle([ans, ans + d[0], ans + d[1]]);
  }
  return [ans, ans + 1, ans + 2];
}

function generate(seed: number): Puzzle<JugsParams> {
  const r = rng(seed);
  const variant = r.pick<JugVariant>(['measure', 'measure', 'split', 'river', 'river']);
  const base = { family: 'jugs', seed, thinkSeconds: 9, stepCount: 3 };
  const blank = { items: [] as string[], eats: [] as [number, number][], room: 0, river: [] as RiverMove[], moves: [] as JugMove[], caps: [] as number[], start: [] as number[], target: 0 };

  if (variant === 'river') {
    for (let attempt = 0; attempt < 5000; attempt++) {
      const n = r.int(3, 5);
      const names = r.shuffle(POOL).slice(0, n);
      const eats = EATS.filter(([a, b]) => names.includes(a) && names.includes(b)).map(([a, b]) => [names.indexOf(a), names.indexOf(b)] as [number, number]);
      if (eats.length < 2) continue;
      const room = r.pick([1, 1, 2]);
      const sol = solveRiver(n, eats, room);
      if (!sol || sol.length < 5 || sol.length > 11) continue;
      const ans = sol.length;
      const options = numberOptions(r, ans, [-4, -2, 2, 4]);
      const rules = eats.map(([a, b]) => `${names[a]} and ${names[b]}`).join(', ');
      const carry = room === 1 ? 'one item at a time' : 'up to two items at a time';
      return {
        ...base,
        key: `jugs:river:${names.join('-')}:${room}`,
        label: 'River crossing',
        question: `A farmer must ferry ${names.join(', ')} across a river. The boat takes the farmer and ${carry}. Left alone together: ${rules} (one eats the other). Fewest crossings to get everything over?`,
        options: options.map(String),
        answerIndex: options.indexOf(ans),
        answer: String(ans),
        params: { ...blank, variant, items: names, eats, room, river: sol, steps: ans, fact: `Shortest plan: ${ans} crossings` },
      };
    }
    throw new Error(`jugs: no river puzzle for seed ${seed}`);
  }

  for (let attempt = 0; attempt < 20000; attempt++) {
    let caps: number[], start: number[], target: number;
    if (variant === 'measure') {
      const a = r.int(3, 9), b = r.int(a + 2, 13);
      caps = [a, b];
      start = [0, 0];
      target = r.int(1, b - 1);
    } else {
      const c = r.pick([8, 10, 12]);
      const a = r.pick(c === 8 ? [5] : c === 10 ? [7, 6] : [8, 7]);
      const b = r.pick(c === 8 ? [3] : c === 10 ? [4, 3] : [5, 4, 3]);
      caps = [c, a, b];
      start = [c, 0, 0];
      target = r.int(1, a - 1);
    }
    if (caps.includes(target)) continue;
    const moves = solveJugs(caps, start, target, variant === 'measure');
    if (!moves || moves.length < 4 || moves.length > 10) continue;
    const ans = moves.length;
    const options = numberOptions(r, ans, [-2, -1, 1, 2, 3]);
    const q = variant === 'measure'
      ? `You have a ${caps[0]} litre jug and a ${caps[1]} litre jug, both empty, with a tap and a drain. The jugs have no markings. Filling, emptying or pouring is one step. Fewest steps to get exactly ${target} litres in one jug?`
      : `A ${caps[0]} litre jug starts full; a ${caps[1]} litre jug and a ${caps[2]} litre jug start empty. The jugs have no markings and you can only pour from one jug into another. Fewest pours to get exactly ${target} litres in one jug?`;
    return {
      ...base,
      key: `jugs:${variant}:${caps.join('-')}>${target}`,
      label: variant === 'measure' ? 'Measure with two jugs' : 'Three jugs',
      question: q,
      options: options.map(String),
      answerIndex: options.indexOf(ans),
      answer: String(ans),
      params: { ...blank, variant, caps, start, target, moves, steps: ans, fact: `Shortest plan: ${ans} ${variant === 'measure' ? 'steps' : 'pours'}` },
    };
  }
  throw new Error(`jugs: no puzzle for seed ${seed}`);
}

function moveText(m: JugMove, caps: number[]): string {
  if (m.kind === 'fill') return `fill the ${caps[m.from]}`;
  if (m.kind === 'empty') return `empty the ${caps[m.from]}`;
  return `pour the ${caps[m.from]} into the ${caps[m.to]}`;
}

function narrate(p: Puzzle<JugsParams>): Line[] {
  const q = p.params;
  const tail = 'Follow for a new puzzle every day.';
  if (q.variant === 'river') {
    const names = q.items;
    const rules = q.eats.map(([a, b]) => `the ${names[a]} eats the ${names[b]}`).join(', and ');
    const carry = q.room === 1 ? 'one item' : 'up to two items';
    const first = q.river.slice(0, 3).map((m) => (m.carry.length ? `take the ${m.carry.map((i) => names[i]).join(' and the ')} ${m.toFar ? 'over' : 'back'}` : `cross ${m.toFar ? 'over' : 'back'} alone`));
    return [
      { id: 'h1', kind: 'hook', text: `A farmer must ferry a ${names.join(', a ')} across a river. The boat holds the farmer and ${carry}.` },
      { id: 'h2', kind: 'hook', text: `Left alone, ${rules}. What is the fewest number of crossings?` },
      { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the boat.' },
      { id: 's1', kind: 'step', step: 1, text: `The shortest plan takes ${q.steps} crossings.` },
      { id: 's2', kind: 'step', step: 2, text: `It starts: ${first.join(', then ')}, and sometimes brings an item back to keep everyone safe.` },
      { id: 'f1', kind: 'final', text: `Sometimes you must go backwards to move forwards. ${tail}` },
    ];
  }
  const first = q.moves.slice(0, 3).map((m) => moveText(m, q.caps));
  const jugs = q.variant === 'measure' ? `a ${q.caps[0]} litre jug and a ${q.caps[1]} litre jug, with no markings` : `a ${q.caps[0]} litre jug that is full, plus a ${q.caps[1]} litre and a ${q.caps[2]} litre jug`;
  return [
    { id: 'h1', kind: 'hook', text: `You have ${jugs}.` },
    { id: 'h2', kind: 'hook', text: `${q.variant === 'measure' ? 'Filling, emptying or pouring is one step.' : 'Each pour is one step.'} What is the fewest steps to get exactly ${q.target} litres in one jug?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the pours.' },
    { id: 's1', kind: 'step', step: 1, text: `It takes ${q.steps} steps.` },
    { id: 's2', kind: 'step', step: 2, text: `The shortest route starts: ${first.join(', then ')}, and keeps going until ${q.target} litres sits in one jug.` },
    { id: 'f1', kind: 'final', text: `Search every possible state and the shortest path is certain. ${tail}` },
  ];
}

export const jugs: Family<JugsParams> = { id: 'jugs', generate, narrate };
