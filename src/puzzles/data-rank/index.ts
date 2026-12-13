// "Which is higher?" Three countries, one World Bank indicator, one year. Every number comes from the pinned dataset.
import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { SOURCE_LINE, SPEC, lastYear, times, valueOf, type DataParams, type IndKey } from '../data-set';
import { END_LINE, list, nameOf, withSeries } from '../data-set/util';

export const RANK_VARIANTS: IndKey[] = ['pop', 'life', 'gdp', 'co2', 'internet', 'urban', 'forest'];
/** The winner must lead the runner-up by at least this factor, so rounding or data revisions cannot flip the answer. */
export const MARGIN = 1.1;

export type RankParams = DataParams & { dir: 'hi' | 'lo'; order: string[]; ratio: number };

function generate(seed: number): Puzzle<RankParams> {
  const r = rng(seed);
  const ind = r.pick(RANK_VARIANTS);
  const spec = SPEC[ind];
  const dir: 'hi' | 'lo' = spec.lo && r.next() < 0.4 ? 'lo' : 'hi';
  const year = lastYear(ind) - r.pick([0, 0, 5, 10]);
  const pool = withSeries(ind, year, year);
  for (let t = 0; t < 5000; t++) {
    const isos = [r.pick(pool), r.pick(pool), r.pick(pool)];
    if (new Set(isos).size < 3) continue;
    const v = (iso: string) => valueOf(ind, iso, year)!;
    const sorted = [...isos].sort((a, b) => (dir === 'hi' ? v(b) - v(a) : v(a) - v(b)));
    const ratio = dir === 'hi' ? v(sorted[0]) / v(sorted[1]) : v(sorted[1]) / v(sorted[0]);
    if (ratio < MARGIN) continue;
    const order = r.shuffle(isos);
    const best = sorted[0];
    const answerIndex = order.indexOf(best);
    const names = order.map(nameOf);
    const entries = order.map((iso) => ({ iso, name: nameOf(iso), values: [v(iso)], label: spec.fmt(v(iso)).screen }));
    return {
      family: 'data-rank',
      seed,
      key: `data-rank:${ind}:${dir}:${year}:${[...isos].sort().join('-')}`,
      label: dir === 'hi' ? 'Which is higher?' : 'Which is lower?',
      question: `Which of these countries had ${dir === 'hi' ? spec.hi : spec.lo} in ${year}?`,
      options: names,
      answerIndex,
      answer: nameOf(best),
      thinkSeconds: 6,
      stepCount: 3,
      params: {
        variant: ind,
        kind: 'rank',
        indicator: ind,
        title: spec.title,
        year0: year,
        year1: year,
        plot: 'raw',
        axisMin: 0,
        entries,
        dir,
        order: sorted,
        ratio,
        fact: `${nameOf(best)}: ${spec.fmt(v(best)).screen}. Next: ${nameOf(sorted[1])}, ${spec.fmt(v(sorted[1])).screen}.`,
        source: SOURCE_LINE,
      },
    };
  }
  throw new Error(`data-rank: no valid trio for seed ${seed}`);
}

function narrate(p: Puzzle<RankParams>): Line[] {
  const { indicator: ind, dir, order, ratio, year1: year } = p.params;
  const spec = SPEC[ind];
  const say = (iso: string) => spec.fmt(valueOf(ind, iso, year)!).spoken;
  const [best, second, third] = order;
  const phrase = dir === 'hi' ? spec.hi : spec.lo;
  return [
    { id: 'h1', kind: 'hook', text: `Three countries: ${list(p.options!)}. We are using World Bank numbers for ${year}.` },
    { id: 'h2', kind: 'hook', text: `Which one had ${phrase}?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the bars.' },
    { id: 's1', kind: 'step', step: 1, text: `${nameOf(best)}, with ${say(best)} in ${year}.` },
    {
      id: 's2',
      kind: 'step',
      step: 2,
      text:
        dir === 'hi'
          ? `That is ${times(ratio)} the figure for ${nameOf(second)}, which had ${say(second)}. ${nameOf(third)} had ${say(third)}.`
          : `The next lowest, ${nameOf(second)}, had ${times(ratio)} as much, at ${say(second)}. ${nameOf(third)} had ${say(third)}.`,
    },
    { id: 'f1', kind: 'final', text: END_LINE },
  ];
}

export const dataRank: Family<RankParams> = { id: 'data-rank', generate, narrate };
