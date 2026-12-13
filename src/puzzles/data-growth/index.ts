// "Which grew more?" Three countries, one indicator, line chart from a start year to the latest year.
import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { SOURCE_LINE, SPEC, lastYear, one, pct, type DataParams, type IndKey } from '../data-set';
import { END_LINE, list, nameOf, seriesOf, withSeries } from '../data-set/util';

export const GROWTH_VARIANTS: IndKey[] = ['pop', 'gdp', 'co2', 'life', 'internet', 'urban'];
export const MARGIN = 0.1; // the winner's change beats the runner-up's by at least 10% of the winner's change

/** The winning change must be big enough to be worth a video: 10 percent, 2 years or 5 points. */
const MIN_CHANGE = { rel: 10, life: 2, pts: 5 };
export type GrowthParams = DataParams & { change: Record<string, number>; order: string[] };

/** Change over the window: percent for relative indicators, years or points otherwise. */
export const changeOf = (ind: IndKey, s: number[]) => (SPEC[ind].growth === 'relative' ? (s[s.length - 1] / s[0] - 1) * 100 : Math.round((s[s.length - 1] - s[0]) * 1000) / 1000);
export const labelOf = (ind: IndKey, c: number) => (SPEC[ind].growth === 'relative' ? `${c < 0 ? '-' : '+'}${pct(Math.abs(c))}%` : `${c < 0 ? '-' : '+'}${one(Math.abs(c))} ${ind === 'life' ? 'yrs' : 'pts'}`);
export const spokenChange = (ind: IndKey, c: number) =>
  SPEC[ind].growth === 'relative' ? `${pct(Math.abs(c))} percent` : `${one(Math.abs(c))} ${ind === 'life' ? 'years' : 'percentage points'}`;

function generate(seed: number): Puzzle<GrowthParams> {
  const r = rng(seed);
  const ind = r.pick(GROWTH_VARIANTS);
  const spec = SPEC[ind];
  const y0 = r.pick([2000, 2000, 2005, 2010]);
  const y1 = lastYear(ind);
  const pool = withSeries(ind, y0, y1);
  for (let t = 0; t < 5000; t++) {
    const isos = [r.pick(pool), r.pick(pool), r.pick(pool)];
    if (new Set(isos).size < 3) continue;
    const series = Object.fromEntries(isos.map((i) => [i, seriesOf(ind, i, y0, y1)!]));
    const change = Object.fromEntries(isos.map((i) => [i, changeOf(ind, series[i])]));
    const sorted = [...isos].sort((a, b) => change[b] - change[a]);
    const [c1, c2] = [change[sorted[0]], change[sorted[1]]];
    // Positive change only, a clear margin, and the rounded labels must stay in the same order.
    if (c1 < MIN_CHANGE[spec.growth === 'relative' ? 'rel' : ind === 'life' ? 'life' : 'pts'] || c2 <= 0 || c1 - c2 < MARGIN * c1) continue;
    if (labelOf(ind, c1) === labelOf(ind, c2)) continue;
    const order = r.shuffle(isos);
    const best = sorted[0];
    const index = spec.growth === 'relative';
    const entries = order.map((iso) => ({
      iso,
      name: nameOf(iso),
      values: index ? series[iso].map((v) => (v / series[iso][0]) * 100) : series[iso],
      label: labelOf(ind, change[iso]),
    }));
    const flat = entries.flatMap((e) => e.values);
    const axisMin = index || spec.axisMin === 0 ? 0 : Math.floor((Math.min(...flat) * 0.95) / 5) * 5;
    return {
      family: 'data-growth',
      seed,
      key: `data-growth:${ind}-growth:${y0}:${[...isos].sort().join('-')}`,
      label: 'Which grew more?',
      question: `Between ${y0} and ${y1}, which country's ${spec.noun} ${spec.growVerb}?`,
      options: order.map(nameOf),
      answerIndex: order.indexOf(best),
      answer: nameOf(best),
      thinkSeconds: 6,
      stepCount: 3,
      params: {
        variant: `${ind}-growth`,
        kind: 'growth',
        indicator: ind,
        title: spec.title,
        year0: y0,
        year1: y1,
        plot: index ? 'index' : 'raw',
        axisMin,
        entries,
        change,
        order: sorted,
        fact: `${nameOf(best)}: ${labelOf(ind, c1)}. Next: ${nameOf(sorted[1])}, ${labelOf(ind, c2)}.`,
        source: SOURCE_LINE,
      },
    };
  }
  throw new Error(`data-growth: no valid trio for seed ${seed}`);
}

function narrate(p: Puzzle<GrowthParams>): Line[] {
  const { indicator: ind, order, change, year0, year1 } = p.params;
  const spec = SPEC[ind];
  const rel = spec.growth === 'relative';
  const [best, second, third] = order;
  const word = rel ? 'grew' : ind === 'life' ? 'gained' : 'rose by';
  return [
    { id: 'h1', kind: 'hook', text: `Three countries: ${list(p.options!)}. We follow their ${spec.noun} from ${year0} to ${year1}, using World Bank numbers.` },
    { id: 'h2', kind: 'hook', text: `Which one ${spec.growVerb}?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the lines.' },
    { id: 's1', kind: 'step', step: 1, text: `${nameOf(best)}.` },
    {
      id: 's2',
      kind: 'step',
      step: 2,
      text: `Its ${spec.noun} ${word} ${spokenChange(ind, change[best])} since ${year0}. ${nameOf(second)} ${rel ? 'grew' : word} ${spokenChange(ind, change[second])} and ${nameOf(third)} ${change[third] < 0 ? 'fell by' : rel ? 'grew' : word} ${spokenChange(ind, change[third])}.`,
    },
    { id: 'f1', kind: 'final', text: END_LINE },
  ];
}

export const dataGrowth: Family<GrowthParams> = { id: 'data-growth', generate, narrate };
