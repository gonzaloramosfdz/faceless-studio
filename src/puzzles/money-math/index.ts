// Money math: pure compound-interest and percentage arithmetic. No products, no advice.
import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { comma, minRelGap, type Rng } from '../common';

export interface Plan {
  label: string;
  principal: number;
  rate: number;
  final: number;
}
export interface MoneyParams {
  variant: 'invest' | 'lossgain' | 'double';
  fact: string;
  source: string;
  /** invest */
  years?: number;
  plans?: Plan[];
  /** lossgain: start amount, percent, order, the three amounts shown as bars */
  start?: number;
  pct?: number;
  order?: 'loss-first' | 'gain-first';
  steps?: { label: string; value: number }[];
  /** double */
  rate?: number;
  exact?: number;
  rule72?: number;
  simple?: number;
}

export const SOURCE = 'Pure math. Not financial advice.';
export const money = (x: number) => `$${comma(x)}`;
export const growth = (principal: number, ratePct: number, years: number) => principal * Math.pow(1 + ratePct / 100, years);
export const orList = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' or $1');
const planText = (p: { principal: number; rate: number }) => `${money(p.principal)} at ${p.rate}%`;

function invest(seed: number, r: Rng): Puzzle<MoneyParams> {
  for (let tries = 0; tries < 500; tries++) {
    const years = r.pick([20, 25, 30, 40]);
    const raw = Array.from({ length: 3 }, () => ({ principal: r.pick([100, 200, 300, 500, 1000, 2000]), rate: r.pick([2, 3, 4, 5, 6, 7, 8, 9, 10]) }));
    if (new Set(raw.map(planText)).size < 3) continue;
    const plans = raw.map((x, i) => ({ label: 'ABC'[i], ...x, final: growth(x.principal, x.rate, years) }));
    const finals = plans.map((x) => x.final);
    if (minRelGap(finals) < 0.1) continue;
    const idx = finals.indexOf(Math.max(...finals));
    // The interesting case: the winner is not the plan that starts with the most money.
    if (plans[idx].principal === Math.max(...plans.map((x) => x.principal))) continue;
    const w = plans[idx];
    return {
      family: 'money-math', seed, key: `money-math:invest:${years}:${plans.map(planText).sort().join('|')}`,
      label: 'Which ends highest?',
      question: `Each plan is left alone for ${years} years, with interest added once a year: ${orList(plans.map(planText))}. Which ends with the most money?`,
      options: plans.map(planText), answerIndex: idx, answer: planText(w),
      thinkSeconds: 8, stepCount: 3,
      params: { variant: 'invest', years, plans, fact: `${planText(w)} grows to ${money(w.final)}`, source: SOURCE },
    };
  }
  throw new Error('invest: no puzzle');
}

function lossgain(seed: number, r: Rng): Puzzle<MoneyParams> {
  const start = r.pick([100, 200, 500, 1000]);
  const pct = r.pick([40, 50, 60, 70, 80]);
  const order = r.pick(['loss-first', 'gain-first'] as const);
  const lose = start * (1 - pct / 100);
  const mid = order === 'loss-first' ? lose : start * (1 + pct / 100);
  const end = start * (1 - (pct * pct) / 10000);
  const o = r.shuffle([money(end), money(start), money(lose)]);
  const first = order === 'loss-first' ? `loses ${pct}%` : `gains ${pct}%`;
  const second = order === 'loss-first' ? `gains ${pct}%` : `loses ${pct}%`;
  return {
    family: 'money-math', seed, key: `money-math:lossgain:${order}:${start}:${pct}`,
    label: 'Where do you end up?',
    question: `A pot of ${money(start)} ${first}, then the next round ${second}. How much is in it now?`,
    options: o, answerIndex: o.indexOf(money(end)), answer: money(end),
    thinkSeconds: 7, stepCount: 3,
    params: {
      variant: 'lossgain', start, pct, order,
      steps: [
        { label: 'Start', value: start },
        { label: order === 'loss-first' ? `−${pct}%` : `+${pct}%`, value: mid },
        { label: order === 'loss-first' ? `+${pct}%` : `−${pct}%`, value: end },
      ],
      fact: `${pct / 100} × ${pct / 100} = ${(pct * pct) / 10000}, so you are ${((pct * pct) / 100)}% short`,
      source: SOURCE,
    },
  };
}

const RATES = [3, 4, 5, 6, 7, 8, 9, 10, 12, 15];
function double(seed: number, r: Rng): Puzzle<MoneyParams> {
  const rate = r.pick(RATES);
  const exact = Math.log(2) / Math.log(1 + rate / 100);
  const simple = 100 / rate;
  const vals = [exact, simple, 50 / rate];
  const txt = vals.map((v) => `${v.toFixed(1)} years`);
  const order = r.shuffle([0, 1, 2]);
  return {
    family: 'money-math', seed, key: `money-math:double:${rate}`,
    label: 'How long to double?',
    question: `Money grows ${rate}% a year, and each year's interest earns interest too. About how many years until it doubles?`,
    options: order.map((i) => txt[i]), answerIndex: order.indexOf(0), answer: txt[0],
    thinkSeconds: 7, stepCount: 3,
    params: {
      variant: 'double', rate, exact, simple, rule72: 72 / rate,
      fact: `Rule of 72: ${(72 / rate).toFixed(1)} years. Exact: ${exact.toFixed(2)} years`,
      source: SOURCE,
    },
  };
}

function generate(seed: number): Puzzle<MoneyParams> {
  const r = rng(seed);
  return r.pick([invest, lossgain, double])(seed, r);
}

function narrate(p: Puzzle<MoneyParams>): Line[] {
  const q = p.params;
  const end = 'This is math, not financial advice. Follow for a new puzzle every day.';
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the math.' };
  const L = (id: string, kind: Line['kind'], text: string, step?: number): Line => ({ id, kind, text, ...(step !== undefined ? { step } : {}) });
  const say = (pl: Plan) => `${pl.principal} dollars at ${pl.rate} percent`;
  if (q.variant === 'invest') {
    const w = q.plans![p.answerIndex!];
    return [
      L('h1', 'hook', `Three plans, each left alone for ${q.years} years, with interest added once a year: ${orList(q.plans!.map(say))}.`),
      L('h2', 'hook', 'Which one ends with the most money?'),
      run,
      L('s1', 'step', `${say(w)}.`, 1),
      L('s2', 'step', `Each year the balance is multiplied by ${(1 + w.rate / 100).toFixed(2)}. After ${q.years} years, ${w.principal} dollars becomes ${comma(w.final)} dollars. ${q.plans!.filter((x) => x !== w).map((x) => `${say(x)} reaches ${comma(x.final)}`).join('; ')}.`, 2),
      L('f1', 'final', `Time and rate can beat a bigger start. ${end}`),
    ];
  }
  if (q.variant === 'lossgain') {
    const first = q.order === 'loss-first' ? 'loses' : 'gains';
    const second = q.order === 'loss-first' ? 'gains' : 'loses';
    const end2 = q.steps![2].value;
    return [
      L('h1', 'hook', `A pot of ${q.start} dollars ${first} ${q.pct} percent. Then it ${second} ${q.pct} percent.`),
      L('h2', 'hook', 'How much is in it now?'),
      run,
      L('s1', 'step', `${comma(end2)} dollars.`, 1),
      L('s2', 'step', `After the first move you have ${comma(q.steps![1].value)} dollars. The second percentage is taken from that new amount, not the old one, so the pot ends ${comma(q.start! - end2)} dollars short.`, 2),
      L('f1', 'final', `Percentages always apply to the current amount. ${end}`),
    ];
  }
  return [
    L('h1', 'hook', `Money grows ${q.rate} percent a year, and the interest earns interest too.`),
    L('h2', 'hook', 'About how many years until it doubles?'),
    run,
    L('s1', 'step', `${q.exact!.toFixed(1)} years.`, 1),
    L('s2', 'step', `The rule of 72 says 72 divided by ${q.rate} is ${q.rule72!.toFixed(1)} years. The exact answer, from the logarithm of 2 over the logarithm of ${(1 + q.rate! / 100).toFixed(2)}, is ${q.exact!.toFixed(2)}. Without compounding it would take ${q.simple!.toFixed(1)}.`, 2),
    L('f1', 'final', `Seventy-two divided by the rate is a fast, close guess. ${end}`),
  ];
}

export const moneyMath: Family<MoneyParams> = { id: 'money-math', generate, narrate };
