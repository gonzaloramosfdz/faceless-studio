import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type SeqRule =
  | { kind: 'arith'; a: number; d: number }
  | { kind: 'geom'; a: number; r: number }
  | { kind: 'alt'; a: number; d1: number; d2: number }
  | { kind: 'altmul'; a: number; d: number; m: number; mulFirst: boolean }
  | { kind: 'square'; k: number }
  | { kind: 'tri'; k: number }
  | { kind: 'cube'; k: number }
  | { kind: 'fib'; a: number; b: number }
  | { kind: 'grow'; a: number; d: number; e: number };

export interface SequenceParams {
  variant: 'steps' | 'alternating' | 'special' | 'fibonacci' | 'growing-gaps';
  rule: SeqRule;
  shown: number[];
  next: number;
  /** One label per arrow: shown.length arrows, the last one leads to the answer. */
  ops: string[];
  ruleText: string;
}

/** Term i (0-based) of a rule. */
export function term(rule: SeqRule, i: number): number {
  switch (rule.kind) {
    case 'arith': return rule.a + rule.d * i;
    case 'geom': return rule.a * rule.r ** i;
    case 'square': return (i + rule.k) ** 2;
    case 'cube': return (i + rule.k) ** 3;
    case 'tri': return ((i + rule.k) * (i + rule.k + 1)) / 2;
    case 'grow': return rule.a + rule.d * i + (rule.e * i * (i - 1)) / 2;
    case 'alt': { let t = rule.a; for (let j = 0; j < i; j++) t += j % 2 === 0 ? rule.d1 : rule.d2; return t; }
    case 'altmul': {
      let t = rule.a;
      for (let j = 0; j < i; j++) t = (j % 2 === 0) === rule.mulFirst ? t * rule.m : t + rule.d;
      return t;
    }
    case 'fib': { let x = rule.a, y = rule.b; for (let j = 0; j < i; j++) [x, y] = [y, x + y]; return x; }
  }
}

// ---- Fitting: every rule family below is tried against the shown terms; each exact fit predicts a next term. ----
const diffs = (t: number[]) => t.slice(1).map((v, i) => v - t[i]);
const allEqual = (t: number[]) => t.every((v) => v === t[0]);

/** Next term for every rule in the generator's rule set that reproduces `t` exactly. */
export function fitAll(t: number[]): number[] {
  const out: number[] = [];
  const n = t.length;
  // constant k-th differences (arithmetic, squares, triangular, cubes, growing gaps)
  for (let k = 1; k <= 3; k++) {
    const ladder: number[][] = [t];
    for (let j = 0; j < k; j++) ladder.push(diffs(ladder[j]));
    const top = ladder[k];
    if (top.length >= 3 && allEqual(top)) {
      let carry = top[top.length - 1];
      for (let j = k - 1; j >= 0; j--) carry += ladder[j][ladder[j].length - 1];
      out.push(carry);
    }
  }
  // constant ratio (cross-multiplied, so no rounding)
  if (n >= 4 && t[0] !== 0) {
    let ok = true;
    for (let i = 1; i < n; i++) if (t[i] * t[0] !== t[i - 1] * t[1]) ok = false;
    if (ok && (t[n - 1] * t[1]) % t[0] === 0) out.push((t[n - 1] * t[1]) / t[0]);
  }
  // alternating +d1, +d2
  if (n >= 5) {
    const d = diffs(t);
    if (d.every((v, i) => v === d[i % 2])) out.push(t[n - 1] + d[(n - 1) % 2]);
  }
  // alternating add d and multiply by m, either order
  if (n >= 5) {
    for (const mulFirst of [false, true]) {
      const jm = mulFirst ? 0 : 1, ja = mulFirst ? 1 : 0;
      if (t[jm] === 0 || t[jm + 1] % t[jm] !== 0) continue;
      const m = t[jm + 1] / t[jm], d = t[ja + 1] - t[ja];
      const step = (v: number, j: number) => ((j % 2 === 0) === mulFirst ? v * m : v + d);
      let ok = true;
      for (let j = 0; j < n - 1; j++) if (step(t[j], j) !== t[j + 1]) ok = false;
      if (ok) out.push(step(t[n - 1], n - 1));
    }
  }
  // two interleaved arithmetic sequences
  if (n >= 6) {
    const ev = t.filter((_, i) => i % 2 === 0), od = t.filter((_, i) => i % 2 === 1);
    const de = diffs(ev), dod = diffs(od);
    if (allEqual(de) && allEqual(dod)) {
      const idx = n; // next index
      out.push(idx % 2 === 0 ? ev[ev.length - 1] + de[0] : od[od.length - 1] + dod[0]);
    }
  }
  // Fibonacci-like: each term is the sum of the two before
  if (n >= 5 && t.every((v, i) => i < 2 || v === t[i - 1] + t[i - 2])) out.push(t[n - 1] + t[n - 2]);
  return out;
}

const fmtOp = (d: number) => (d >= 0 ? `+${d}` : `−${-d}`);

function opsOf(rule: SeqRule, all: number[]): string[] {
  // all = shown terms plus the next one
  const ops: string[] = [];
  for (let i = 1; i < all.length; i++) {
    if (rule.kind === 'geom') ops.push(`×${rule.r}`);
    else if (rule.kind === 'altmul') ops.push((i % 2 === 1) === rule.mulFirst ? `×${rule.m}` : fmtOp(rule.d));
    else if (rule.kind === 'fib') ops.push(i < 2 ? '' : `${all[i - 2]}+${all[i - 1]}`);
    else ops.push(fmtOp(all[i] - all[i - 1]));
  }
  return ops;
}

function describe(rule: SeqRule): string {
  switch (rule.kind) {
    case 'arith': return rule.d >= 0 ? `add ${rule.d} each time` : `subtract ${-rule.d} each time`;
    case 'geom': return `multiply by ${rule.r} each time`;
    case 'alt': return `add ${rule.d1}, then ${rule.d2 >= 0 ? 'add' : 'subtract'} ${Math.abs(rule.d2)}, and repeat`;
    case 'altmul': return rule.mulFirst ? `multiply by ${rule.m}, then add ${rule.d}, and repeat` : `add ${rule.d}, then multiply by ${rule.m}, and repeat`;
    case 'square': return 'these are square numbers';
    case 'cube': return 'these are cube numbers';
    case 'tri': return 'these are triangular numbers: the gaps grow by one each step';
    case 'fib': return 'each number is the sum of the two before it';
    case 'grow': return `the gaps grow by ${rule.e} each step`;
  }
}

const KIND_OF: Record<SequenceParams['variant'], (r: ReturnType<typeof rng>) => SeqRule> = {
  steps: (r) =>
    r.next() < 0.55
      ? { kind: 'arith', a: r.int(1, 20), d: r.pick([2, 3, 4, 5, 6, 7, 8, 9, -2, -3, -4, -5]) }
      : { kind: 'geom', a: r.int(1, 6), r: r.pick([2, 3, 4]) },
  alternating: (r) =>
    r.next() < 0.5
      ? { kind: 'alt', a: r.int(2, 20), d1: r.int(2, 9), d2: r.pick([-4, -3, -2, 1, 2, 3, 5]) }
      : { kind: 'altmul', a: r.int(1, 5), d: r.int(1, 6), m: r.pick([2, 3]), mulFirst: r.next() < 0.5 },
  special: (r) => r.pick<SeqRule>([{ kind: 'square', k: r.int(1, 5) }, { kind: 'tri', k: r.int(1, 4) }, { kind: 'cube', k: r.int(1, 3) }]),
  fibonacci: (r) => ({ kind: 'fib', a: r.int(1, 5), b: r.int(1, 8) }),
  'growing-gaps': (r) => ({ kind: 'grow', a: r.int(1, 12), d: r.int(1, 4), e: r.pick([1, 2, 3]) }),
};
const SHOWN: Record<SequenceParams['variant'], number> = { steps: 5, alternating: 6, special: 6, fibonacci: 6, 'growing-gaps': 6 };
const VARIANTS = Object.keys(KIND_OF) as SequenceParams['variant'][];

function distractors(shown: number[], answer: number, r: ReturnType<typeof rng>): number[] {
  const n = shown.length;
  const last = shown[n - 1];
  const gap = last - shown[n - 2];
  const cands = [last + gap, last * 2, answer + 1, answer - 1, answer + 2, answer - 2, last + shown[1] - shown[0], answer + gap, answer - gap, answer + 10, last + 1, last + last - shown[n - 3]];
  const pool = [...new Set(cands)].filter((v) => v !== answer && v > 0 && !shown.includes(v) && v < 10000);
  const picked = r.shuffle(pool).slice(0, 2);
  let pad = 3;
  while (picked.length < 2) { const v = answer + pad++; if (!picked.includes(v) && v !== answer) picked.push(v); }
  return picked;
}

function generate(seed: number): Puzzle<SequenceParams> {
  const r = rng(seed);
  const variant = r.pick(VARIANTS);
  for (let tries = 0; tries < 200; tries++) {
    const rule = KIND_OF[variant](r);
    const n = SHOWN[variant];
    const all = Array.from({ length: n + 1 }, (_, i) => term(rule, i));
    const shown = all.slice(0, n), next = all[n];
    if (all.some((v) => v < 1 || v > 9999 || !Number.isInteger(v))) continue;
    if (new Set(shown).size < n - 1) continue;
    const fits = new Set(fitAll(shown));
    if (fits.size !== 1 || !fits.has(next)) continue;
    const opts = r.shuffle([next, ...distractors(shown, next, r)]);
    const text = describe(rule);
    return {
      family: 'sequence',
      seed,
      key: `sequence:${variant}:${rule.kind}:${shown.join(',')}`,
      label: 'What comes next?',
      question: `${shown.join(', ')}, ... What number comes next?`,
      options: opts.map(String),
      answerIndex: opts.indexOf(next),
      answer: String(next),
      thinkSeconds: 8,
      stepCount: 3,
      params: { variant, rule, shown, next, ops: opsOf(rule, all), ruleText: text },
    };
  }
  throw new Error(`sequence: no unique rule for seed ${seed}`);
}

const list = (t: number[]) => t.join(', ');

function narrate(p: Puzzle<SequenceParams>): Line[] {
  const { shown, next, ruleText, rule } = p.params;
  const end = 'Follow for a new puzzle every day.';
  const tail = shown.slice(-2);
  return [
    { id: 'h1', kind: 'hook', text: `Look at this number pattern. ${list(shown)}.` },
    { id: 'h2', kind: 'hook', text: 'What number comes next?' },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the pattern.' },
    { id: 's1', kind: 'step', step: 1, text: `The next number is ${next}.` },
    { id: 's2', kind: 'step', step: 2, text: rule.kind === 'fib'
        ? `Each number is the sum of the two before it, so ${tail[0]} plus ${tail[1]} makes ${next}.`
        : `The rule: ${ruleText}. That takes ${shown[shown.length - 1]} to ${next}.` },
    { id: 'f1', kind: 'final', text: `Find the rule between neighbours and the rest follows. ${end}` },
  ];
}

export const sequence: Family<SequenceParams> = { id: 'sequence', generate, narrate };
