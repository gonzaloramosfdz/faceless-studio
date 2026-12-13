import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type IllusionVariant = 'muller-lyer' | 'ebbinghaus' | 'ponzo' | 'contrast';
export interface Seg { x1: number; y1: number; x2: number; y2: number }
export interface Circle { cx: number; cy: number; r: number }
export type Fins = 'tips' | 'tails';

/** Everything is drawn from this geometry in a 100-unit-wide viewBox. A is the first item (top / left), B the second. */
export interface IllusionParams {
  variant: IllusionVariant;
  equal: boolean;
  fact: string;
  /** Muller-Lyer lines and Ponzo bars: A on top, B below. */
  segs?: [Seg, Seg];
  fins?: [Fins, Fins];
  /** Ebbinghaus centre circles: A left, B right. `bigRing` is the side with large surrounding circles. */
  circles?: [Circle, Circle];
  bigRing?: 0 | 1;
  /** Contrast: grey of centre square A (left) and B (right) as hex; `darkSide` is the panel with the dark surround. */
  grays?: [string, string];
  darkSide?: 0 | 1;
}

const hex = (g: number) => '#' + g.toString(16).padStart(2, '0').repeat(3);
const len = (s: Seg) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);

type R = ReturnType<typeof rng>;
/** Two whole-number sizes: identical, or differing by at least 12 percent (larger one on a random side). */
function pairOf(r: R, equal: boolean, lo: number, hi: number): [number, number] {
  const s = r.int(lo, hi);
  if (equal) return [s, s];
  let l = s;
  while (l / s < 1.12) l = Math.round(s * (1.13 + r.next() * 0.17));
  return r.next() < 0.5 ? [s, l] : [l, s];
}
const pct = (a: number, b: number) => Math.round((Math.max(a, b) / Math.min(a, b) - 1) * 100);

interface Spec {
  variant: IllusionVariant;
  key: string;
  label: string;
  question: string;
  names: [string, string, string]; // A, B, equal
  sizes: [number, number]; // the measured quantity for A and B
  params: IllusionParams;
  /** For contrast the answer is the darker side (smaller value). */
  darker?: boolean;
}

function finish(seed: number, r: R, s: Spec): Puzzle<IllusionParams> {
  const [a, b] = s.sizes;
  const equal = a === b;
  const winner = equal ? 2 : (s.darker ? a < b : a > b) ? 0 : 1;
  const order = r.shuffle([0, 1, 2]);
  const options = order.map((i) => s.names[i]);
  return {
    family: 'illusion',
    seed,
    key: `illusion:${s.variant}:${s.key}`,
    label: s.label,
    question: s.question,
    options,
    answerIndex: order.indexOf(winner),
    answer: s.names[winner],
    thinkSeconds: 6,
    stepCount: 3,
    params: { ...s.params, equal },
  };
}

function mullerLyer(seed: number, r: R) {
  const equal = r.next() < 0.4;
  const [la, lb] = pairOf(r, equal, 42, 56);
  const f0: Fins = r.pick(['tips', 'tails']);
  const f1: Fins = f0 === 'tips' ? 'tails' : 'tips';
  const A: Seg = { x1: 50 - la / 2, y1: 16, x2: 50 + la / 2, y2: 16 };
  const B: Seg = { x1: 50 - lb / 2, y1: 40, x2: 50 + lb / 2, y2: 40 };
  const fact = la === lb ? 'Both lines measure exactly the same' : `The ${la > lb ? 'top' : 'bottom'} line is really ${pct(la, lb)}% longer`;
  return finish(seed, r, {
    variant: 'muller-lyer',
    key: `${la}:${lb}:${f0}`,
    label: 'Which line is longer?',
    question: 'Two horizontal lines, one with arrowheads at its ends and one with reversed arrowheads. Which is longer?',
    names: ['Top line', 'Bottom line', 'Equal'],
    sizes: [len(A), len(B)],
    params: { variant: 'muller-lyer', equal, fact, segs: [A, B], fins: [f0, f1] },
  });
}

function ebbinghaus(seed: number, r: R) {
  const equal = r.next() < 0.4;
  const [ra, rb] = pairOf(r, equal, 5, 7);
  const bigRing = r.pick([0, 1]) as 0 | 1;
  const fact = ra === rb ? 'Both centre circles are exactly the same size' : `The ${ra > rb ? 'left' : 'right'} centre circle is really ${pct(ra, rb)}% bigger`;
  return finish(seed, r, {
    variant: 'ebbinghaus',
    key: `${ra}:${rb}:${bigRing}`,
    label: 'Which centre circle is bigger?',
    question: 'Each centre circle is ringed by other circles, large ones on one side and small ones on the other. Which centre circle is bigger?',
    names: ['Left circle', 'Right circle', 'Same size'],
    sizes: [ra, rb],
    params: {
      variant: 'ebbinghaus',
      equal,
      fact,
      circles: [{ cx: 27, cy: 28, r: ra }, { cx: 73, cy: 28, r: rb }],
      bigRing,
    },
  });
}

function ponzo(seed: number, r: R) {
  const equal = r.next() < 0.4;
  const [la, lb] = pairOf(r, equal, 13, 16);
  const A: Seg = { x1: 50 - la / 2, y1: 22, x2: 50 + la / 2, y2: 22 };
  const B: Seg = { x1: 50 - lb / 2, y1: 54, x2: 50 + lb / 2, y2: 54 };
  const fact = la === lb ? 'Both bars measure exactly the same' : `The ${la > lb ? 'top' : 'bottom'} bar is really ${pct(la, lb)}% longer`;
  return finish(seed, r, {
    variant: 'ponzo',
    key: `${la}:${lb}`,
    label: 'Which bar is longer?',
    question: 'Two bars sit between rails that meet in the distance, like train tracks. Which bar is longer?',
    names: ['Top bar', 'Bottom bar', 'Equal'],
    sizes: [len(A), len(B)],
    params: { variant: 'ponzo', equal, fact, segs: [A, B] },
  });
}

function contrast(seed: number, r: R) {
  const equal = r.next() < 0.4;
  let ga: number, gb: number;
  if (equal) ga = gb = r.int(110, 150);
  else {
    const lo = r.int(100, 130);
    const hi = lo + r.pick([32, 40, 48]);
    [ga, gb] = r.next() < 0.5 ? [lo, hi] : [hi, lo];
  }
  const darkSide = r.pick([0, 1]) as 0 | 1;
  const fact = ga === gb ? `Both squares are exactly ${hex(ga)}` : `The ${ga < gb ? 'left' : 'right'} square is really darker: ${hex(Math.min(ga, gb))} against ${hex(Math.max(ga, gb))}`;
  return finish(seed, r, {
    variant: 'contrast',
    key: `${ga}:${gb}:${darkSide}`,
    label: 'Which square is darker?',
    question: 'A grey square sits on a dark background on one side and on a light background on the other. Which centre square is darker?',
    names: ['Left square', 'Right square', 'Same shade'],
    sizes: [ga, gb],
    darker: true,
    params: { variant: 'contrast', equal, fact, grays: [hex(ga), hex(gb)], darkSide },
  });
}

function generate(seed: number): Puzzle<IllusionParams> {
  const r = rng(seed);
  return r.pick([mullerLyer, ebbinghaus, ponzo, contrast])(seed, r);
}

function narrate(p: Puzzle<IllusionParams>): Line[] {
  const { variant, equal, fact } = p.params;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the proof.' };
  const end = 'Follow for a new puzzle every day.';
  const rule = 'Trust the ruler, not your eyes.';
  const real = variant === 'contrast' ? `The ${p.params.grays![0] < p.params.grays![1] ? 'left' : 'right'} square is really darker.` : `${fact.replace('%', ' percent')}.`;
  const common = (h1: string, q: string, same: string, why: string): Line[] => [
    { id: 'h1', kind: 'hook', text: h1 },
    { id: 'h2', kind: 'hook', text: q },
    run,
    { id: 's1', kind: 'step', step: 1, text: equal ? same : real },
    { id: 's2', kind: 'step', step: 2, text: why },
    { id: 'f1', kind: 'final', text: `${rule} ${end}` },
  ];
  const note = equal ? '' : ' This time the difference is real, so measuring beats guessing both ways.';
  if (variant === 'muller-lyer')
    return common('Here are two horizontal lines. One ends in arrowheads, the other in reversed arrowheads.', 'Which line is longer?', 'They are exactly the same length.', `The fins fool your sense of depth, so your brain misjudges the line.${note}`);
  if (variant === 'ebbinghaus')
    return common('Two circles in the middle. One is ringed by big circles, the other by tiny ones.', 'Which centre circle is bigger?', 'They are exactly the same size.', `Your brain compares each circle with its neighbours, so big neighbours make it look small.${note}`);
  if (variant === 'ponzo')
    return common('Two bars between rails that run into the distance, like train tracks.', 'Which bar is longer?', 'They are exactly the same length.', `The rails look like depth, so your brain assumes the upper bar is farther away and stretches it.${note}`);
  return common('Two grey squares. One sits on a dark background, the other on a light one.', 'Which centre square is darker?', 'They are exactly the same shade.', `Your brain judges grey by what surrounds it, not by the grey itself.${note}`);
}

export const illusion: Family<IllusionParams> = { id: 'illusion', generate, narrate };
