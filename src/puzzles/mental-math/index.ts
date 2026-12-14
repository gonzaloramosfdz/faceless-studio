import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export interface MathStep {
  /** Short instruction shown on the board. */
  text: string;
  /** What you get after this step. */
  value: string;
}
export interface MentalMathParams {
  variant: 'times-11' | 'square-5' | 'near-100' | 'tip-15';
  /** Operands: the number(s) in the question. For tip-15, n1 is the bill in whole dollars. */
  n1: number;
  n2: number;
  steps: MathStep[];
  /** The straightforward method, shown as the slow racer. */
  slow: string;
  fact: string;
}

const money = (cents: number) => `$${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const spokenMoney = (cents: number) => {
  const d = Math.floor(cents / 100), c = cents % 100;
  return c === 0 ? `${d} dollars` : `${d} dollars and ${c} cents`;
};

function pickOptions(r: ReturnType<typeof rng>, answer: number, wrong: number[], fmt: (v: number) => string) {
  const pool = [...new Set(wrong)].filter((v) => v !== answer && v > 0);
  const picked = r.shuffle(pool).slice(0, 2);
  // a believable slip is preferred, but always make sure there are two distinct wrong answers
  for (let k = 1; picked.length < 2; k++) if (!picked.includes(answer + 10 * k) && answer + 10 * k !== answer) picked.push(answer + 10 * k);
  const opts = r.shuffle([answer, ...picked]);
  return { options: opts.map(fmt), answerIndex: opts.indexOf(answer), answer: fmt(answer) };
}

function times11(seed: number, r: ReturnType<typeof rng>): Puzzle<MentalMathParams> {
  let n: number;
  do n = r.int(13, 98); while (n % 10 === 0 || n % 11 === 0);
  const a = Math.floor(n / 10), b = n % 10, s = a + b;
  const ans = a * 100 + s * 10 + b;
  const carry = s >= 10;
  const o = pickOptions(r, ans, [Number(`${a}${s}${b}`), ans + 10, ans - 10, ans + 11, ans - 11, ans + 100, ans - 1, ans + 1], String);
  return {
    family: 'mental-math',
    seed,
    key: `mental-math:times-11:${n}`,
    label: 'Mental math race',
    question: `${n} × 11 in two seconds, no calculator. What is it?`,
    ...o,
    thinkSeconds: 7,
    stepCount: 3,
    params: {
      variant: 'times-11',
      n1: n,
      n2: 11,
      steps: [
        { text: 'Split the digits', value: `${a} | ${b}` },
        { text: 'Add them', value: `${a} + ${b} = ${s}` },
        { text: carry ? 'Sum in the middle, carry the 1' : 'Put the sum in the middle', value: String(ans) },
      ],
      slow: `${n} × 10 + ${n}`,
      fact: `${a}(${a}+${b})${b}${carry ? ', carry the 1' : ''}`,
    },
  };
}

function square5(seed: number, r: ReturnType<typeof rng>): Puzzle<MentalMathParams> {
  const a = r.int(1, 9);
  const n = a * 10 + 5;
  const ans = n * n;
  const o = pickOptions(r, ans, [a * a * 100 + 25, ans + 100, ans - 100, ans + 25, ans - 25, a * (a + 1) * 100 + 5, ans + 50], String);
  return {
    family: 'mental-math',
    seed,
    key: `mental-math:square-5:${n}`,
    label: 'Mental math race',
    question: `What is ${n} squared? Beat the calculator with a trick.`,
    ...o,
    thinkSeconds: 7,
    stepCount: 3,
    params: {
      variant: 'square-5',
      n1: n,
      n2: n,
      steps: [
        { text: 'Take the tens digit', value: String(a) },
        { text: 'Multiply by the next number up', value: `${a} × ${a + 1} = ${a * (a + 1)}` },
        { text: 'Write 25 after it', value: String(ans) },
      ],
      slow: `${n} × ${n} long multiplication`,
      fact: `Squares ending in 5: tens × (tens+1), then 25`,
    },
  };
}

function near100(seed: number, r: ReturnType<typeof rng>): Puzzle<MentalMathParams> {
  const dx = r.int(2, 9), dy = r.int(2, 9);
  const x = 100 - dx, y = 100 - dy;
  const ans = x * y;
  const left = 100 - dx - dy, right = dx * dy;
  const o = pickOptions(r, ans, [left * 100 + dx + dy, Number(`${left}${right}`), ans + 100, ans - 100, ans + 10, ans - 10, (left + 1) * 100 + right], String);
  return {
    family: 'mental-math',
    seed,
    key: `mental-math:near-100:${x}:${y}`,
    label: 'Mental math race',
    question: `${x} × ${y} in your head. No pen, no calculator.`,
    ...o,
    thinkSeconds: 8,
    stepCount: 3,
    params: {
      variant: 'near-100',
      n1: x,
      n2: y,
      steps: [
        { text: 'How far under 100?', value: `${dx} and ${dy}` },
        { text: 'Subtract crosswise', value: `${x} − ${dy} = ${left}` },
        { text: 'Multiply the gaps', value: `${dx} × ${dy} = ${String(right).padStart(2, '0')}` },
        { text: 'Join the two parts', value: String(ans) },
      ],
      slow: `${x} × ${y} long multiplication`,
      fact: `(100−${dx})(100−${dy}): ${left} then ${String(right).padStart(2, '0')}`,
    },
  };
}

function tip15(seed: number, r: ReturnType<typeof rng>): Puzzle<MentalMathParams> {
  const bill = 2 * r.int(10, 49); // even whole dollars, 20..98
  const ten = bill * 10, five = bill * 5, total = bill * 15; // cents
  const o = pickOptions(r, total, [ten, bill * 20, bill * 25, total + 30, total - 30, total + five, ten + ten + five], (c) => money(c));
  return {
    family: 'mental-math',
    seed,
    key: `mental-math:tip-15:${bill}`,
    label: 'Mental math race',
    question: `Your bill is $${bill}. What is a 15% tip? Do it in your head.`,
    ...o,
    thinkSeconds: 8,
    stepCount: 3,
    params: {
      variant: 'tip-15',
      n1: bill,
      n2: 15,
      steps: [
        { text: '10%: shift the decimal', value: money(ten) },
        { text: '5%: half of that', value: money(five) },
        { text: 'Add them up', value: money(total) },
      ],
      slow: `${bill} × 0.15 on paper`,
      fact: `15% = 10% + half of 10%`,
    },
  };
}

function generate(seed: number): Puzzle<MentalMathParams> {
  const r = rng(seed);
  return r.pick([times11, square5, near100, tip15])(seed, r);
}

const end = 'Follow for a new puzzle every day.';

function narrate(p: Puzzle<MentalMathParams>): Line[] {
  const { variant, n1, n2, steps } = p.params;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the trick.' };
  const lines = (h1: string, h2: string, s1: string, s2: string, f1: string): Line[] => [
    { id: 'h1', kind: 'hook', text: h1 },
    { id: 'h2', kind: 'hook', text: h2 },
    run,
    { id: 's1', kind: 'step', step: 1, text: s1 },
    { id: 's2', kind: 'step', step: 2, text: s2 },
    { id: 'f1', kind: 'final', text: `${f1} ${end}` },
  ];
  if (variant === 'times-11') {
    const a = Math.floor(n1 / 10), b = n1 % 10;
    return lines(
      `What is ${n1} times 11? No calculator, and you have two seconds.`,
      'There is a trick that makes it easy.',
      `It is ${n1 * 11}.`,
      `Split the digits, ${a} and ${b}. Add them to get ${a + b}. Put that sum between the two digits${a + b >= 10 ? ', and carry the one' : ''}.`,
      'Any two digit number times eleven works this way.',
    );
  }
  if (variant === 'square-5') {
    const a = Math.floor(n1 / 10);
    return lines(
      `What is ${n1} squared? Try it without a calculator.`,
      'Numbers ending in five have a shortcut.',
      `It is ${n1 * n1}.`,
      `Take the tens digit, ${a}. Multiply it by the next number up, ${a + 1}, to get ${a * (a + 1)}. Then write twenty five after it.`,
      'Every square ending in five ends in twenty five.',
    );
  }
  if (variant === 'near-100') {
    const dx = 100 - n1, dy = 100 - n2;
    return lines(
      `What is ${n1} times ${n2}? Both numbers are close to a hundred.`,
      'That makes it a two second trick.',
      `It is ${n1 * n2}.`,
      `You are ${dx} and ${dy} under a hundred. Take ${dy} from ${n1} to get ${n1 - dy}. Multiply the gaps, ${dx} times ${dy}, to get ${dx * dy}. Join them.`,
      'The closer to a hundred, the easier it gets.',
    );
  }
  const cents = n1 * 15;
  return lines(
    `Your bill is ${n1} dollars. What is a fifteen percent tip?`,
    'Do it in your head, before the timer ends.',
    `The tip is ${spokenMoney(cents)}.`,
    `Ten percent is ${spokenMoney(n1 * 10)}, just move the decimal. Five percent is half of that, ${spokenMoney(n1 * 5)}. Add them together.`,
    'Ten percent plus half of it is fifteen percent.',
  );
}

export const mentalMath: Family<MentalMathParams> = { id: 'mental-math', generate, narrate };
