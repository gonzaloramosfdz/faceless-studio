// "Who overtook?" Three countries: one was lowest at the start year and is highest at the latest year.
import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { SOURCE_LINE, SPEC, lastYear, valueOf, type DataParams, type IndKey } from '../data-set';
import { END_LINE, list, nameOf, seriesOf, withSeries } from '../data-set/util';

export const CROSS_VARIANTS: IndKey[] = ['pop', 'gdp', 'co2', 'internet', 'urban', 'forest'];
export const MARGIN = 1.1; // the climber is at least 10% below both others at the start, and 10% above both at the end
export const MAX_SPREAD = 4; // at the end the highest value is at most 4 times the lowest, so lines stay readable

export type CrossParams = DataParams & { climber: string };

const memo = new Map<string, [string, string, string][]>();
/** Every trio (climber first) that meets the margins. Enumerated once per indicator and start year. */
function candidates(ind: IndKey, y0: number, y1: number) {
  const id = `${ind}:${y0}`;
  if (!memo.has(id)) {
    const pool = withSeries(ind, y0, y1);
    const v = (iso: string, y: number) => valueOf(ind, iso, y)!;
    const out: [string, string, string][] = [];
    for (const a of pool)
      for (let i = 0; i < pool.length; i++)
        for (let j = i + 1; j < pool.length; j++) {
          const [b, c] = [pool[i], pool[j]];
          if (a === b || a === c) continue;
          if (![b, c].every((o) => v(a, y0) * MARGIN <= v(o, y0) && v(a, y1) >= v(o, y1) * MARGIN)) continue;
          const end = [a, b, c].map((x) => v(x, y1));
          if (Math.max(...end) / Math.min(...end) <= MAX_SPREAD) out.push([a, b, c]);
        }
    memo.set(id, out);
  }
  return memo.get(id)!;
}

function generate(seed: number): Puzzle<CrossParams> {
  const r = rng(seed);
  const ind = r.pick(CROSS_VARIANTS);
  const spec = SPEC[ind];
  const y0 = r.pick([2000, 2000, 2005]);
  const y1 = lastYear(ind);
  const v = (iso: string, y: number) => valueOf(ind, iso, y)!;
  const all = candidates(ind, y0, y1);
  {
    const [a, b, c] = r.pick(all);
    const order = r.shuffle([a, b, c]);
    const entries = order.map((iso) => ({ iso, name: nameOf(iso), values: seriesOf(ind, iso, y0, y1)!, label: spec.fmt(v(iso, y1)).screen }));
    const flat = entries.flatMap((e) => e.values);
    const axisMin = spec.axisMin === 0 ? 0 : Math.floor((Math.min(...flat) * 0.95) / 5) * 5;
    return {
      family: 'data-cross',
      seed,
      key: `data-cross:${ind}-overtake:${y0}:${[a, b, c].sort().join('-')}`,
      label: 'Who overtook?',
      question: `Which country had the lowest ${spec.noun} in ${y0} but the highest in ${y1}?`,
      options: order.map(nameOf),
      answerIndex: order.indexOf(a),
      answer: nameOf(a),
      thinkSeconds: 6,
      stepCount: 3,
      params: {
        variant: `${ind}-overtake`,
        kind: 'cross',
        indicator: ind,
        title: spec.title,
        year0: y0,
        year1: y1,
        plot: 'raw',
        axisMin,
        entries,
        climber: a,
        fact: `${nameOf(a)}: from ${spec.fmt(v(a, y0)).screen} to ${spec.fmt(v(a, y1)).screen}`,
        source: SOURCE_LINE,
      },
    };
  }
}

function narrate(p: Puzzle<CrossParams>): Line[] {
  const { indicator: ind, climber, year0, year1, entries } = p.params;
  const spec = SPEC[ind];
  const say = (iso: string, y: number) => spec.fmt(valueOf(ind, iso, y)!).spoken;
  const rest = entries.filter((e) => e.iso !== climber);
  return [
    { id: 'h1', kind: 'hook', text: `Three countries: ${list(p.options!)}. We follow their ${spec.noun} from ${year0} to ${year1}, using World Bank numbers.` },
    { id: 'h2', kind: 'hook', text: `One of them was lowest in ${year0} and is highest in ${year1}. Which one?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the lines.' },
    { id: 's1', kind: 'step', step: 1, text: `${nameOf(climber)}.` },
    {
      id: 's2',
      kind: 'step',
      step: 2,
      text: `In ${year0} it had ${say(climber, year0)}, the lowest of the three. By ${year1} it had ${say(climber, year1)}, ahead of ${rest[0].name} with ${say(rest[0].iso, year1)} and ${rest[1].name} with ${say(rest[1].iso, year1)}.`,
    },
    { id: 'f1', kind: 'final', text: END_LINE },
  ];
}

export const dataCross: Family<CrossParams> = { id: 'data-cross', generate, narrate };
