import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { byId, type Country, countries, fmtDeg, fmtKm, fmtLat, KM_PER_DEGREE, latSpanDeg, latSpanKm } from '../geo-data';

export interface GeoLengthParams {
  variant: 'longer' | 'farthest-north' | 'tip-to-tip';
  ids: string[];
  fact: string;
}

/** Span as the viewer can check it from the two latitudes that are shown. */
const rd = (d: number) => Math.sign(d) * Math.round(Math.abs(d));
const shown = (c: Country) => rd(c.lat[1]) - rd(c.lat[0]);
const pool = () => countries.filter((c) => c.size);
const km = (n: number) => `${fmtKm(n)} km`;

function longer(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoLengthParams> {
  const S = pool();
  for (let tries = 0; tries < 500; tries++) {
    const [a, b] = [r.pick(S), r.pick(S)];
    const [sa, sb] = [latSpanDeg(a), latSpanDeg(b)];
    if (a.id === b.id || Math.abs(sa - sb) < 3 || Math.max(sa, sb) / Math.min(sa, sb) < 1.2) continue;
    const win = sa > sb ? a : b;
    const options = r.shuffle([a.name, b.name, 'Same length']);
    return {
      family: 'geo-length',
      seed,
      key: `geo-length:longer:${a.id}:${b.id}`,
      label: 'Which is longer?',
      question: `Which country stretches further from its northern tip to its southern tip: ${a.name} or ${b.name}?`,
      options,
      answerIndex: options.indexOf(win.name),
      answer: win.name,
      thinkSeconds: 6,
      stepCount: 3,
      params: { variant: 'longer', ids: [a.id, b.id], fact: `${a.name} ${fmtDeg(shown(a))}°, ${b.name} ${fmtDeg(shown(b))}° of latitude` },
    };
  }
  throw new Error('no pair');
}

function farthestNorth(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoLengthParams> {
  const S = pool();
  for (let tries = 0; tries < 2000; tries++) {
    const three = [r.pick(S), r.pick(S), r.pick(S)];
    if (new Set(three.map((c) => c.id)).size < 3) continue;
    const lats = three.map((c) => c.lat[1]).sort((x, y) => y - x);
    if (lats[0] - lats[1] < 3 || lats[1] - lats[2] < 3 || Math.round(lats[0]) === Math.round(lats[1])) continue;
    const win = three.reduce((a, b) => (b.lat[1] > a.lat[1] ? b : a));
    return {
      family: 'geo-length',
      seed,
      key: `geo-length:farthest-north:${three.map((c) => c.id).join(':')}`,
      label: 'Which is furthest north?',
      question: `Which of these three countries reaches furthest north: ${three[0].name}, ${three[1].name} or ${three[2].name}?`,
      options: three.map((c) => c.name),
      answerIndex: three.indexOf(win),
      answer: win.name,
      thinkSeconds: 6,
      stepCount: 3,
      params: { variant: 'farthest-north', ids: three.map((c) => c.id), fact: three.map((c) => `${c.name} ${fmtLat(c.lat[1])}`).join(', ') },
    };
  }
  throw new Error('no triple');
}

function tipToTip(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoLengthParams> {
  const S = pool().filter((c) => latSpanDeg(c) >= 7);
  const c = r.pick(S);
  const right = Math.round(latSpanKm(c) / 100) * 100;
  const wrongs = [Math.round((right * 0.55) / 100) * 100, Math.round((right * 1.6) / 100) * 100];
  const options = r.shuffle([right, ...wrongs].map(km));
  return {
    family: 'geo-length',
    seed,
    key: `geo-length:tip-to-tip:${c.id}`,
    label: 'How far?',
    question: `About how far is it in a straight line, north to south, from the northern tip of ${c.name} to its southern tip?`,
    options,
    answerIndex: options.indexOf(km(right)),
    answer: km(right),
    thinkSeconds: 7,
    stepCount: 3,
    params: { variant: 'tip-to-tip', ids: [c.id], fact: `${fmtDeg(shown(c))}° × ${fmtDeg(KM_PER_DEGREE)} km ≈ ${km(right)}` },
  };
}

function generate(seed: number): Puzzle<GeoLengthParams> {
  const r = rng(seed);
  return r.pick([longer, farthestNorth, tipToTip])(seed, r);
}

const end = 'Follow for a new map puzzle every day.';
const degWord = (n: number) => `${fmtDeg(n)} degrees`;

function narrate(p: Puzzle<GeoLengthParams>): Line[] {
  const { variant } = p.params;
  const cs = p.params.ids.map((id) => byId[id]);
  const run = (text: string): Line => ({ id: 's0', kind: 'step', step: 0, text });
  if (variant === 'longer') {
    const [a, b] = cs;
    const win = latSpanDeg(a) > latSpanDeg(b) ? a : b;
    const lose = win === a ? b : a;
    return [
      { id: 'h1', kind: 'hook', text: `Measure ${a.name} and ${b.name} from their northern tip to their southern tip.` },
      { id: 'h2', kind: 'hook', text: 'Which one stretches further?' },
      run('Lock in your answer. Now watch both measured on the same scale.'),
      { id: 's1', kind: 'step', step: 1, text: `${win.name} does. It spans ${degWord(shown(win))} of latitude, about ${fmtKm(latSpanKm(win))} kilometers. ${cap2(lose.name)} spans ${degWord(shown(lose))}, about ${fmtKm(latSpanKm(lose))} kilometers.` },
      { id: 's2', kind: 'step', step: 2, text: `${win.name} runs from ${fmtLat(win.lat[0])} to ${fmtLat(win.lat[1])}. One degree of latitude is always about ${fmtDeg(KM_PER_DEGREE)} kilometers, so the difference in latitude gives the length.` },
      { id: 'f1', kind: 'final', text: `Width on a map can fool you, but latitude does not. ${end}` },
    ];
  }
  if (variant === 'farthest-north') {
    const ranked = [...cs].sort((x, y) => y.lat[1] - x.lat[1]);
    return [
      { id: 'h1', kind: 'hook', text: `Take ${cs[0].name}, ${cs[1].name} and ${cs[2].name}. Look for the most northern point of each.` },
      { id: 'h2', kind: 'hook', text: 'Which country reaches furthest north?' },
      run('Lock in your answer. Now watch a line sweep up from the south.'),
      { id: 's1', kind: 'step', step: 1, text: `${ranked[0].name} does, up to ${fmtLat(ranked[0].lat[1])}.` },
      { id: 's2', kind: 'step', step: 2, text: `${ranked[1].name} stops at ${fmtLat(ranked[1].lat[1])}, and ${ranked[2].name} at ${fmtLat(ranked[2].lat[1])}. Latitude measures how far north or south of the equator a place is.` },
      { id: 'f1', kind: 'final', text: `Latitude decides it, not the shape of the map. ${end}` },
    ];
  }
  const [c] = cs;
  return [
    { id: 'h1', kind: 'hook', text: `Stand at the northern tip of ${c.name}, then walk straight south to its southern tip.` },
    { id: 'h2', kind: 'hook', text: 'About how far is that?' },
    run('Lock in your answer. Now watch the distance get measured.'),
    { id: 's1', kind: 'step', step: 1, text: `About ${fmtKm(latSpanKm(c))} kilometers.` },
    { id: 's2', kind: 'step', step: 2, text: `${c.name} runs from ${fmtLat(c.lat[0])} to ${fmtLat(c.lat[1])}, which is ${degWord(shown(c))} of latitude. One degree is about ${fmtDeg(KM_PER_DEGREE)} kilometers, so the total is about ${fmtKm(latSpanKm(c))}.` },
    { id: 'f1', kind: 'final', text: `Degrees of latitude turn straight into distance. ${end}` },
  ];
}
const cap2 = (s: string) => s[0].toUpperCase() + s.slice(1);

export const geoLength: Family<GeoLengthParams> = { id: 'geo-length', generate, narrate };
