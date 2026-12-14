import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type SortAlgo = 'bubble' | 'insertion' | 'selection' | 'merge' | 'quick';
export const ALGOS: SortAlgo[] = ['bubble', 'insertion', 'selection', 'merge', 'quick'];
export const NAME: Record<SortAlgo, string> = {
  bubble: 'Bubble sort',
  insertion: 'Insertion sort',
  selection: 'Selection sort',
  merge: 'Merge sort',
  quick: 'Quick sort',
};

/** One counted step: a comparison (`c`, array unchanged) or a move (`m`, a swap or one write). */
export interface Lane {
  algo: SortAlgo;
  cost: number;
  compares: number;
  moves: number;
  /** State of the bars before step 0, then after every step: frames.length === cost + 1. */
  frames: number[][];
  /** Step k touched these two positions (or one, repeated). */
  hl: [number, number][];
  kind: ('c' | 'm')[];
}
export interface SortParams {
  variant: 'first' | 'last' | 'nearly';
  input: number[];
  lanes: Lane[];
  /** Lane that is the answer. */
  target: number;
  fact: string;
}

/** The rules are fixed so the count is exact:
 *  bubble: neighbour swaps, stops after a pass without swaps. insertion: swaps a bar back one place at a time.
 *  selection: finds the smallest remaining bar, one swap per round (none if it is already in place).
 *  merge: top-down, left half = floor(len/2); every bar written back during a merge is one move.
 *  quick: Lomuto partition, last bar as pivot; a swap of a bar with itself is skipped. */
export function trace(algo: SortAlgo, input: number[]): Lane {
  const a = [...input];
  const n = a.length;
  const frames: number[][] = [[...a]];
  const hl: [number, number][] = [];
  const kind: ('c' | 'm')[] = [];
  let compares = 0, moves = 0;
  const cmp = (i: number, j: number) => { compares++; hl.push([i, j]); kind.push('c'); frames.push([...a]); return a[i] - a[j]; };
  const swap = (i: number, j: number) => { [a[i], a[j]] = [a[j], a[i]]; moves++; hl.push([i, j]); kind.push('m'); frames.push([...a]); };
  const write = (i: number, v: number) => { a[i] = v; moves++; hl.push([i, i]); kind.push('m'); frames.push([...a]); };

  if (algo === 'bubble') {
    for (let end = n - 1; end > 0; end--) {
      let swapped = false;
      for (let i = 0; i < end; i++) if (cmp(i, i + 1) > 0) { swap(i, i + 1); swapped = true; }
      if (!swapped) break;
    }
  } else if (algo === 'insertion') {
    for (let i = 1; i < n; i++) for (let j = i; j > 0; j--) { if (cmp(j - 1, j) > 0) swap(j - 1, j); else break; }
  } else if (algo === 'selection') {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) if (cmp(j, m) < 0) m = j;
      if (m !== i) swap(i, m);
    }
  } else if (algo === 'merge') {
    const ms = (lo: number, hi: number) => {
      if (hi - lo < 2) return;
      const mid = lo + Math.floor((hi - lo) / 2);
      ms(lo, mid); ms(mid, hi);
      const left = a.slice(lo, mid), right = a.slice(mid, hi);
      let i = 0, j = 0, k = lo;
      while (i < left.length && j < right.length) {
        // Compare the two heads (positions are where they sit in the source halves).
        compares++; hl.push([lo + i, mid + j]); kind.push('c'); frames.push([...a]);
        write(k++, left[i] <= right[j] ? left[i++] : right[j++]);
      }
      while (i < left.length) write(k++, left[i++]);
      while (j < right.length) write(k++, right[j++]);
    };
    ms(0, n);
  } else {
    const qs = (lo: number, hi: number) => {
      if (lo >= hi) return;
      let i = lo;
      for (let j = lo; j < hi; j++) if (cmp(j, hi) < 0) { if (i !== j) swap(i, j); i++; }
      if (i !== hi) swap(i, hi);
      qs(lo, i - 1); qs(i + 1, hi);
    };
    qs(0, n - 1);
  }
  return { algo, cost: compares + moves, compares, moves, frames, hl, kind };
}

const WHY: Record<SortAlgo, { win: string; lose: string }> = {
  bubble: {
    win: 'Bubble sort only swaps neighbours, but it stops after the first pass with no swap, so a nearly sorted row is almost free',
    lose: 'Bubble sort swaps only neighbours, so every out-of-place bar crawls to its spot one step at a time',
  },
  insertion: {
    win: 'Insertion sort slides each bar back only as far as it needs to go, so it does little work on bars that are near their place',
    lose: 'Insertion sort slides every bar back one place at a time, which is a long trip for bars that start far away',
  },
  selection: {
    win: 'Selection sort needs at most one swap per round, and here the bars were already close to their places',
    lose: 'Selection sort checks every remaining bar in every round, however sorted the row already is',
  },
  merge: {
    win: 'Merge sort splits the row in halves and merges them, which keeps the work low on a messy row',
    lose: 'Merge sort rewrites every bar at each level of merging, and that adds up even when the row is nearly sorted',
  },
  quick: {
    win: 'Quick sort splits the row around a pivot and the pivots here landed near the middle',
    lose: 'Quick sort with the last bar as pivot makes lopsided splits on a row that is nearly sorted, so it does far more work',
  },
};

function pickLanes(r: ReturnType<typeof rng>, input: number[]) {
  const algos = r.shuffle(ALGOS).slice(0, 3);
  return algos.map((a) => trace(a, input));
}

function generate(seed: number): Puzzle<SortParams> {
  const r = rng(seed);
  const variant = r.pick<SortParams['variant']>(['first', 'first', 'last', 'nearly', 'nearly']);
  for (let attempt = 0; attempt < 20000; attempt++) {
    const n = r.int(9, 11);
    let input: number[];
    if (variant === 'nearly') {
      input = Array.from({ length: n }, (_, i) => i + 1);
      const swaps = r.int(2, 3);
      for (let s = 0; s < swaps; s++) { const i = r.int(0, n - 2); [input[i], input[i + 1]] = [input[i + 1], input[i]]; }
    } else {
      input = r.shuffle(Array.from({ length: n }, (_, i) => i + 1));
    }
    if (input.every((v, i) => v === i + 1)) continue;
    const lanes = pickLanes(r, input);
    const costs = lanes.map((l) => l.cost);
    const order = [0, 1, 2].sort((x, y) => costs[x] - costs[y]);
    let target: number;
    if (variant === 'last') {
      if (costs[order[2]] < costs[order[1]] * 1.1) continue;
      target = order[2];
    } else {
      if (costs[order[1]] < costs[order[0]] * 1.1) continue;
      target = order[0];
      if (variant === 'nearly') {
        const w = lanes[target].algo;
        if (w !== 'insertion' && w !== 'bubble') continue;
        if (!lanes.some((l) => l.algo === 'merge' || l.algo === 'quick')) continue;
      }
    }
    const t = lanes[target];
    const first = variant !== 'last';
    const sorted = [0, 1, 2].map((i) => `${NAME[lanes[i].algo]} ${costs[i]}`).join(', ');
    const label = variant === 'nearly' ? 'Nearly sorted trap' : first ? 'Which sort finishes first?' : 'Which sort finishes last?';
    const setup = variant === 'nearly' ? `${n} bars are almost in order, with just a couple of neighbours swapped.` : `${n} bars are in random order.`;
    return {
      family: 'sort-race',
      seed,
      key: `sort-race:${variant}:${lanes.map((l) => l.algo).join('+')}:${input.join('')}`,
      label,
      question: `${setup} Three sorting algorithms race to sort the same bars. Score = comparisons plus moves, and the lowest score finishes first. Which finishes ${first ? 'first' : 'last'}?`,
      options: lanes.map((l) => NAME[l.algo]),
      answerIndex: target,
      answer: NAME[t.algo],
      thinkSeconds: 8,
      stepCount: 3,
      params: {
        variant,
        input,
        lanes,
        target,
        fact: `${first ? 'Winner' : 'Slowest'}: ${NAME[t.algo]}, ${t.cost} steps (${sorted})`,
      },
    };
  }
  throw new Error(`sort-race: no puzzle for seed ${seed}`);
}

function narrate(p: Puzzle<SortParams>): Line[] {
  const { variant, lanes, target, input } = p.params;
  const names = lanes.map((l) => NAME[l.algo]);
  const first = variant !== 'last';
  const t = lanes[target];
  const others = lanes.filter((_, i) => i !== target);
  const setup = variant === 'nearly' ? `These ${input.length} bars are almost sorted already.` : `These ${input.length} bars are in random order.`;
  return [
    { id: 'h1', kind: 'hook', text: `${setup} Three sorting algorithms race on the very same bars.` },
    { id: 'h2', kind: 'hook', text: `Score is comparisons plus moves. ${names[0]}, ${names[1]}, or ${names[2]}: which finishes ${first ? 'first' : 'last'}?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the race.' },
    { id: 's1', kind: 'step', step: 1, text: `${NAME[t.algo]} finishes ${first ? 'first' : 'last'} with ${t.cost} steps. The others took ${others[0].cost} and ${others[1].cost}.` },
    { id: 's2', kind: 'step', step: 2, text: `${WHY[t.algo][first ? 'win' : 'lose']}.` },
    { id: 'f1', kind: 'final', text: 'Count the work, not the reputation. Follow for a new puzzle every day.' },
  ];
}

export const sortRace: Family<SortParams> = { id: 'sort-race', generate, narrate };
