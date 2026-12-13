import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type MatchVariant = 'move' | 'remove' | 'add';
/** A stick position: slot 0..4 is A, operator, B, equals, C; bit is the segment inside the slot. */
export type Spot = [number, number];
export interface MatchParams {
  variant: MatchVariant;
  /** Start and target as one bit mask per slot (digits use seven-segment bits a..g = 0..6; operator: bit 0 bar, bit 1 upright; equals: top, bottom). */
  start: number[];
  target: number[];
  startStr: string;
  targetStr: string;
  /** The stick taken away (null when adding) and the spot it lands on (null when removing). */
  from: Spot | null;
  to: Spot | null;
  fact: string;
}

const DIGIT = [0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111];
export const WIDTHS = [7, 2, 7, 2, 7];
const OP_CHAR: Record<number, string> = { 1: '-', 3: '+' };

const digitOf = (m: number) => DIGIT.indexOf(m);
/** Decode a state into text, or null if some slot is not a legal symbol. */
export function decode(s: number[]): string | null {
  const a = digitOf(s[0]), b = digitOf(s[2]), c = digitOf(s[4]);
  if (a < 0 || b < 0 || c < 0 || !OP_CHAR[s[1]] || s[3] !== 3) return null;
  return `${a}${OP_CHAR[s[1]]}${b}=${c}`;
}
export const isTrue = (text: string) => {
  const m = /^(\d)([+-])(\d)=(\d)$/.exec(text)!;
  return (m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3]) === +m[4];
};
export const encode = (a: number, op: '+' | '-', b: number, c: number) => [DIGIT[a], op === '+' ? 3 : 1, DIGIT[b], 3, DIGIT[c]];

interface Result { state: number[]; from: Spot | null; to: Spot | null }
/** Every state reachable by exactly one move / removal / addition that is a legal equation, true or false. */
export function neighbours(s: number[], variant: MatchVariant): Result[] {
  const out: Result[] = [];
  const sticks: Spot[] = [], empty: Spot[] = [];
  s.forEach((m, slot) => { for (let b = 0; b < WIDTHS[slot]; b++) ((m >> b) & 1 ? sticks : empty).push([slot, b]); });
  const flip = (st: number[], [slot, b]: Spot) => st.map((m, i) => (i === slot ? m ^ (1 << b) : m));
  if (variant === 'move') for (const f of sticks) for (const t of empty) out.push({ state: flip(flip(s, f), t), from: f, to: t });
  if (variant === 'remove') for (const f of sticks) out.push({ state: flip(s, f), from: f, to: null });
  if (variant === 'add') for (const t of empty) out.push({ state: flip(s, t), from: null, to: t });
  return out.filter((r) => decode(r.state) !== null);
}

const count = (s: number[]) => s.reduce((n, m) => n + m.toString(2).split('1').length - 1, 0);

const NAME = (ch: string) => (ch === '+' ? 'plus' : ch === '-' ? 'minus' : ch);
const spoken = (t: string) => `${t[0]} ${NAME(t[1])} ${t[2]} equals ${t[4]}`;
const show = (t: string) => t.replace(/([+-=])/g, ' $1 ').replace(/\s+/g, ' ').trim();

function generate(seed: number): Puzzle<MatchParams> {
  const r = rng(seed);
  const variant = r.pick<MatchVariant>(['move', 'move', 'remove', 'add']);
  const inverse: MatchVariant = variant === 'remove' ? 'add' : variant === 'add' ? 'remove' : 'move';
  for (let attempt = 0; attempt < 5000; attempt++) {
    const a = r.int(0, 9), b = r.int(0, 9), op = r.pick<'+' | '-'>(['+', '-']);
    const c = op === '+' ? a + b : a - b;
    if (c < 0 || c > 9) continue;
    const target = encode(a, op, b, c);
    const starts = neighbours(target, inverse).filter((x) => !isTrue(decode(x.state)!));
    if (!starts.length) continue;
    const start = r.pick(starts).state;
    const sols = new Map<string, Result>();
    for (const n of neighbours(start, variant)) {
      const text = decode(n.state)!;
      if (isTrue(text)) sols.set(text, n);
    }
    if (sols.size !== 1) continue;
    const [targetStr, sol] = [...sols.entries()][0];
    const startStr = decode(start)!;
    const reach = neighbours(start, variant).map((n) => decode(n.state)!);
    const falseNear = [...new Set(reach.filter((t) => !isTrue(t)))];
    // Plausible true equations the stick cannot reach.
    const trueFar: string[] = [];
    for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) for (const o of ['+', '-'] as const) {
      const z = o === '+' ? x + y : x - y;
      if (z < 0 || z > 9) continue;
      const t = `${x}${o}${y}=${z}`;
      if (t === targetStr || t === startStr || reach.includes(t)) continue;
      const d = encode(x, o, y, z).reduce((n, m, i) => n + count([m ^ start[i]]), 0);
      if (d <= 4) trueFar.push(t);
    }
    if (!falseNear.length || !trueFar.length) continue;
    const options = r.shuffle([targetStr, r.pick(falseNear), r.pick(trueFar)]);
    const how = variant === 'move' ? 'Move exactly one matchstick' : variant === 'remove' ? 'Remove exactly one matchstick' : 'Add exactly one matchstick';
    return {
      family: 'matchsticks',
      seed,
      key: `matchsticks:${variant}:${startStr}>${targetStr}`,
      label: variant === 'move' ? 'Move one matchstick' : variant === 'remove' ? 'Remove one matchstick' : 'Add one matchstick',
      question: `This equation is made of matchsticks, and it is wrong: ${show(startStr)}. ${how} to make it true. Which equation do you get?`,
      options: options.map(show),
      answerIndex: options.indexOf(targetStr),
      answer: show(targetStr),
      thinkSeconds: 8,
      stepCount: 3,
      params: { variant, start, target: sol.state, startStr, targetStr, from: sol.from, to: sol.to, fact: `${show(targetStr)} is true` },
    };
  }
  throw new Error(`matchsticks: no puzzle for seed ${seed}`);
}

function narrate(p: Puzzle<MatchParams>): Line[] {
  const { variant, startStr, targetStr, start, target } = p.params;
  const verb = variant === 'move' ? 'Move exactly one stick' : variant === 'remove' ? 'Remove exactly one stick' : 'Add exactly one stick';
  const sym = (m: number, slot: number) => (slot === 1 ? NAME(OP_CHAR[m]) : String(digitOf(m)));
  const changes = start
    .map((m, i) => ({ i, m, t: target[i] }))
    .filter((x) => x.m !== x.t)
    .map((x) => `the ${x.i === 1 ? sym(x.m, 1) : sym(x.m, x.i)} becomes ${sym(x.t, x.i)}`);
  const lead = variant === 'move' ? 'One stick moves' : variant === 'remove' ? 'One stick comes out' : 'One stick goes in';
  const body = changes.length === 1 ? `${changes[0]}` : `${changes[0]} and ${changes[1]}`;
  return [
    { id: 'h1', kind: 'hook', text: `This equation is built from matchsticks, and it is wrong: ${spoken(startStr)}.` },
    { id: 'h2', kind: 'hook', text: `${verb} to fix it. Which equation do you get?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the stick.' },
    { id: 's1', kind: 'step', step: 1, text: `You get ${spoken(targetStr)}.` },
    { id: 's2', kind: 'step', step: 2, text: `${lead}: ${body}. Now both sides match.` },
    { id: 'f1', kind: 'final', text: 'Check every symbol, not only the digits. Follow for a new puzzle every day.' },
  ];
}

export const matchsticks: Family<MatchParams> = { id: 'matchsticks', generate, narrate };
