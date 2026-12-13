import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { byId, cap, countries, fmtArea, fmtLat, mercatorAreaKm2, midLat, type Country } from '../geo-data';

export interface GeoSizeParams {
  variant: 'trap' | 'fits';
  /** trap: the two countries. fits: [small, big]. */
  ids: [string, string];
  /** Stored spherical areas in km2, same order as ids. */
  areas: [number, number];
  /** trap: id that looks bigger on a flat (Mercator) map. */
  looksBigger?: string;
  /** fits: area ratio big / small and the whole number answer. */
  ratio?: number;
  n?: number;
  fact: string;
}

const pool = () => countries.filter((c) => c.size);
let trapPairs: [Country, Country][] | null = null;
/** Pairs where the flat map shows the opposite size order to the truth, each by at least 15%. */
function traps(): [Country, Country][] {
  if (trapPairs) return trapPairs;
  const S = pool();
  const M = new Map(S.map((c) => [c.id, mercatorAreaKm2(c)]));
  const out: [Country, Country][] = [];
  for (const a of S)
    for (const b of S) {
      if (a.area <= b.area) continue; // a is truly bigger
      const ma = M.get(a.id)!, mb = M.get(b.id)!;
      // b looks bigger; a (truly bigger) sits nearer the equator.
      if (a.area / b.area >= 1.15 && mb / ma >= 1.15 && Math.abs(midLat(a)) < Math.abs(midLat(b))) out.push([a, b]);
    }
  return (trapPairs = out);
}

function trap(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoSizeParams> {
  const [big, flat] = r.pick(traps());
  const [a, b] = r.shuffle([big, flat]);
  const options = r.shuffle([a.name, b.name, 'Same size']);
  return {
    family: 'geo-size',
    seed,
    key: `geo-size:trap:${a.id}:${b.id}`,
    label: 'Which is bigger?',
    question: `On a flat world map, ${flat.name} looks bigger than ${big.name}. Which country really covers more land?`,
    options,
    answerIndex: options.indexOf(big.name),
    answer: big.name,
    thinkSeconds: 7,
    stepCount: 3,
    params: { variant: 'trap', ids: [a.id, b.id], areas: [a.area, b.area], looksBigger: flat.id, fact: `${big.name} ${fmtArea(big.area)}, ${flat.name} ${fmtArea(flat.area)}` },
  };
}

let fitPairs: { small: Country; big: Country; ratio: number; n: number }[] | null = null;
function fits() {
  if (fitPairs) return fitPairs;
  const S = pool();
  const out: { small: Country; big: Country; ratio: number; n: number }[] = [];
  for (const small of S)
    for (const big of S) {
      const ratio = big.area / small.area;
      const n = Math.round(ratio);
      if (ratio >= 3 && ratio <= 30 && Math.abs(ratio - n) / n <= 0.05) out.push({ small, big, ratio, n });
    }
  return (fitPairs = out);
}

function howMany(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoSizeParams> {
  const { small, big, ratio, n } = r.pick(fits());
  const right = `${n} times`;
  const options = r.shuffle([right, `${n * 2} times`, `${Math.ceil(n / 2)} times`]);
  return {
    family: 'geo-size',
    seed,
    key: `geo-size:fits:${small.id}:${big.id}`,
    label: 'How many times?',
    question: `How many times would ${small.name} fit inside ${big.name}, going by land area?`,
    options,
    answerIndex: options.indexOf(right),
    answer: right,
    thinkSeconds: 7,
    stepCount: 3,
    params: { variant: 'fits', ids: [small.id, big.id], areas: [small.area, big.area], ratio, n, fact: `${big.name} is about ${n} times ${small.name}` },
  };
}

function generate(seed: number): Puzzle<GeoSizeParams> {
  const r = rng(seed);
  return r.pick([trap, howMany])(seed, r);
}

const end = 'Follow for a new map puzzle every day.';

function narrate(p: Puzzle<GeoSizeParams>): Line[] {
  const { variant, ids, areas } = p.params;
  const [a, b] = [byId[ids[0]], byId[ids[1]]];
  const run: Line = { id: 's0', kind: 'step', step: 0, text: variant === 'trap' ? 'Lock in your answer. Now watch the flat map shrink back to true size.' : 'Lock in your answer. Now watch the small country fill the big one.' };
  if (variant === 'trap') {
    const flat = byId[p.params.looksBigger!];
    const big = flat.id === a.id ? b : a;
    return [
      { id: 'h1', kind: 'hook', text: `On a flat world map, ${flat.name} looks bigger than ${big.name}.` },
      { id: 'h2', kind: 'hook', text: 'But which country really has more land?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `${big.name} is bigger. It covers ${fmtArea(big.area)}, and ${flat.name} covers ${fmtArea(flat.area)}.` },
      { id: 's2', kind: 'step', step: 2, text: `A flat map stretches land more the further it is from the equator. The middle of ${flat.name} is about ${fmtLat(midLat(flat))}, and the middle of ${big.name} is about ${fmtLat(midLat(big))}.` },
      { id: 'f1', kind: 'final', text: `Maps cannot keep shape and size both right. ${end}` },
    ];
  }
  const { ratio, n } = p.params;
  return [
    { id: 'h1', kind: 'hook', text: `${a.name} covers ${fmtArea(areas[0])}. ${b.name} covers ${fmtArea(areas[1])}.` },
    { id: 'h2', kind: 'hook', text: `How many times would ${a.name} fit inside ${b.name}?` },
    run,
    { id: 's1', kind: 'step', step: 1, text: `About ${n} times.` },
    { id: 's2', kind: 'step', step: 2, text: `Divide the big area by the small one and you get ${ratio!.toFixed(1)}, so ${a.name} fits about ${n} times.` },
    { id: 'f1', kind: 'final', text: `${cap(b.name)} is about ${n} times the size of ${a.name}. ${end}` },
  ];
}

export const geoSize: Family<GeoSizeParams> = { id: 'geo-size', generate, narrate };
