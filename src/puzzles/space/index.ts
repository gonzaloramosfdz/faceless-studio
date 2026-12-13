// Space: planets and the Moon, from the NASA Planetary Fact Sheet (vendored in data.json).
import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { comma, minRelGap, scaledOptions, type Rng } from '../common';
import data from './data.json';

export interface Body {
  name: string;
  diameterKm: number;
  massE24kg: number;
  gravity: number;
  dayHours: number;
  sunDistMKm: number | null;
  orbitDays: number;
  moons: number;
}
export const BODIES = data.bodies as Body[];
export const SOURCE = 'Source: NASA Planetary Fact Sheet';
/** Speed of light, km/s (exact by definition of the metre). */
export const LIGHT_KM_S = 299792.458;
export const PERSON_KG = 60;

export const byName = (n: string) => BODIES.find((b) => b.name === n)!;
const the = (n: string) => (n === 'Moon' ? 'the Moon' : n);
const orList = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' or $1');

export interface Row {
  label: string;
  value: number;
  text: string;
}
export interface SpaceParams {
  variant: 'fit' | 'weigh' | 'day' | 'light';
  rows: Row[];
  /** fit: the big and small body and the ratio of their diameters */
  big?: string;
  small?: string;
  ratio?: number;
  /** weigh: most | least. day: longest | shortest. */
  dir?: string;
  /** light: planet, distance from the Sun in km, light travel time in seconds */
  planet?: string;
  distKm?: number;
  seconds?: number;
  fact: string;
  source: string;
}

export const fmtTime = (s: number) => (s < 6000 ? `${(s / 60).toFixed(1)} min` : `${(s / 3600).toFixed(1)} hours`);
export const fmtDay = (h: number) => (h >= 48 ? `${(h / 24).toFixed(1)} days` : `${h.toFixed(1)} hours`);
export const fmtNewton = (n: number) => `${comma(n)} N`;

const PAIRS: [string, string][] = [];
for (const big of BODIES) for (const small of BODIES) {
  const q = big.diameterKm / small.diameterKm;
  if (big !== small && q >= 2.5 && q <= 25) PAIRS.push([big.name, small.name]);
}

function pickSet(r: Rng, values: (b: Body) => number, gap: number): Body[] {
  for (let i = 0; i < 200; i++) {
    const s = r.shuffle(BODIES).slice(0, 3);
    if (minRelGap(s.map(values)) >= gap) return s;
  }
  throw new Error('no set');
}

function fit(seed: number, r: Rng): Puzzle<SpaceParams> {
  const [bn, sn] = r.pick(PAIRS);
  const ratio = byName(bn).diameterKm / byName(sn).diameterKm;
  const shown = ratio.toFixed(1);
  const o = scaledOptions(r, Number(shown), (x) => x.toFixed(1));
  const sp = sn === 'Moon' ? 'Moons' : `${sn}s`;
  return {
    family: 'space', seed, key: `space:fit:${bn}:${sn}`,
    label: 'How many fit?',
    question: `How many ${sp} would fit side by side across the diameter of ${the(bn)}?`,
    options: o.options, answerIndex: o.answerIndex, answer: o.options[o.answerIndex],
    thinkSeconds: 7, stepCount: 3,
    params: {
      variant: 'fit', big: bn, small: sn, ratio, rows: [],
      fact: `${comma(byName(bn).diameterKm)} km ÷ ${comma(byName(sn).diameterKm)} km = ${shown}`,
      source: SOURCE,
    },
  };
}

function weigh(seed: number, r: Rng): Puzzle<SpaceParams> {
  const dir = r.pick(['most', 'least']);
  const set = pickSet(r, (b) => b.gravity, 0.1);
  const rows = set.map((b) => ({ label: b.name, value: PERSON_KG * b.gravity, text: fmtNewton(PERSON_KG * b.gravity) }));
  const vals = rows.map((x) => x.value);
  const idx = vals.indexOf(dir === 'most' ? Math.max(...vals) : Math.min(...vals));
  const w = rows[idx];
  return {
    family: 'space', seed, key: `space:weigh:${dir}:${set.map((b) => b.name).sort().join('-')}`,
    label: dir === 'most' ? 'Where would you weigh most?' : 'Where would you weigh least?',
    question: `A ${PERSON_KG} kg person stands on ${orList(set.map((b) => the(b.name)))}. Where would they weigh ${dir}?`,
    options: set.map((b) => b.name), answerIndex: idx, answer: w.label,
    thinkSeconds: 6, stepCount: 3,
    params: {
      variant: 'weigh', dir, rows,
      fact: `Weight = mass × gravity: ${PERSON_KG} × ${set[idx].gravity} = ${comma(w.value)} N`,
      source: SOURCE,
    },
  };
}

function day(seed: number, r: Rng): Puzzle<SpaceParams> {
  const dir = r.pick(['longest', 'shortest']);
  const set = pickSet(r, (b) => b.dayHours, 0.1);
  const rows = set.map((b) => ({ label: b.name, value: b.dayHours, text: fmtDay(b.dayHours) }));
  const vals = rows.map((x) => x.value);
  const idx = vals.indexOf(dir === 'longest' ? Math.max(...vals) : Math.min(...vals));
  return {
    family: 'space', seed, key: `space:day:${dir}:${set.map((b) => b.name).sort().join('-')}`,
    label: dir === 'longest' ? 'Which day is longest?' : 'Which day is shortest?',
    question: `Which has the ${dir} day, from one sunrise to the next: ${orList(set.map((b) => the(b.name)))}?`,
    options: set.map((b) => b.name), answerIndex: idx, answer: rows[idx].label,
    thinkSeconds: 6, stepCount: 3,
    params: { variant: 'day', dir, rows, fact: `${rows[idx].label}: one day is ${rows[idx].text}`, source: SOURCE },
  };
}

function light(seed: number, r: Rng): Puzzle<SpaceParams> {
  const planet = r.pick(BODIES.filter((b) => b.sunDistMKm !== null));
  const distKm = planet.sunDistMKm! * 1e6;
  const seconds = distKm / LIGHT_KM_S;
  const o = scaledOptions(r, seconds, fmtTime);
  return {
    family: 'space', seed, key: `space:light:${planet.name}`,
    label: 'How long does sunlight take?',
    question: `Sunlight travels 300,000 km every second. How long does it take to reach ${planet.name}?`,
    options: o.options, answerIndex: o.answerIndex, answer: o.options[o.answerIndex],
    thinkSeconds: 7, stepCount: 3,
    params: {
      variant: 'light', rows: [], planet: planet.name, distKm, seconds,
      fact: `${planet.sunDistMKm} million km ÷ 299,792 km/s = ${fmtTime(seconds)}`,
      source: SOURCE,
    },
  };
}

function generate(seed: number): Puzzle<SpaceParams> {
  const r = rng(seed);
  return r.pick([fit, weigh, day, light])(seed, r);
}

function narrate(p: Puzzle<SpaceParams>): Line[] {
  const q = p.params;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the numbers.' };
  const end = 'Data from NASA. Follow for a new puzzle every day.';
  const L = (id: string, kind: Line['kind'], text: string, step?: number): Line => ({ id, kind, text, ...(step !== undefined ? { step } : {}) });
  if (q.variant === 'fit') {
    const bd = byName(q.big!), sd = byName(q.small!);
    const sp = sd.name === 'Moon' ? 'Moons' : `${sd.name}s`;
    return [
      L('h1', 'hook', `Line up ${sp} side by side across the whole width of ${the(bd.name)}.`),
      L('h2', 'hook', 'How many would fit?'),
      run,
      L('s1', 'step', `About ${q.ratio!.toFixed(1)}.`, 1),
      L('s2', 'step', `${bd.name} is ${comma(bd.diameterKm)} kilometers across and ${the(sd.name)} is ${comma(sd.diameterKm)}. Divide one by the other and you get ${q.ratio!.toFixed(1)}.`, 2),
      L('f1', 'final', `Size compares by diameter, not by looks. ${end}`),
    ];
  }
  if (q.variant === 'weigh') {
    const w = q.rows[p.answerIndex!];
    const g = byName(w.label).gravity;
    return [
      L('h1', 'hook', `A ${PERSON_KG} kilogram person visits three worlds: ${orList(q.rows.map((x) => the(x.label)))}.`),
      L('h2', 'hook', `Where would they weigh ${q.dir}?`),
      run,
      L('s1', 'step', `${w.label}.`, 1),
      L('s2', 'step', `Weight is mass times gravity. Gravity on ${the(w.label)} is ${g} meters per second squared, so ${PERSON_KG} kilograms weigh ${comma(w.value)} newtons.`, 2),
      L('f1', 'final', `Mass stays the same everywhere. Only weight changes. ${end}`),
    ];
  }
  if (q.variant === 'day') {
    const w = q.rows[p.answerIndex!];
    return [
      L('h1', 'hook', `Three worlds: ${orList(q.rows.map((x) => the(x.label)))}. One sunrise to the next is a day.`),
      L('h2', 'hook', `Which one has the ${q.dir} day?`),
      run,
      L('s1', 'step', `${w.label}.`, 1),
      L('s2', 'step', `On ${the(w.label)} one day lasts ${w.text}. The others: ${q.rows.filter((_, i) => i !== p.answerIndex).map((x) => `${x.label}, ${x.text}`).join('; ')}.`, 2),
      L('f1', 'final', `A day is how long a world takes to turn toward the Sun again. ${end}`),
    ];
  }
  return [
    L('h1', 'hook', `Light moves at three hundred thousand kilometers every second. ${q.planet} is ${byName(q.planet!).sunDistMKm} million kilometers from the Sun.`),
    L('h2', 'hook', 'How long does sunlight take to get there?'),
    run,
    L('s1', 'step', `${fmtTime(q.seconds!)}.`, 1),
    L('s2', 'step', `Distance divided by speed: ${byName(q.planet!).sunDistMKm} million kilometers divided by 299,792 kilometers per second is ${comma(q.seconds!)} seconds.`, 2),
    L('f1', 'final', `Every sunbeam you feel left the Sun minutes ago. ${end}`),
  ];
}

export const space: Family<SpaceParams> = { id: 'space', generate, narrate };
