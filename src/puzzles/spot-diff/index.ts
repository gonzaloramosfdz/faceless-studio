import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

type R = ReturnType<typeof rng>;

export type Kind = 'house' | 'tree' | 'sun' | 'cloud' | 'flower' | 'fish' | 'bubble' | 'jelly' | 'starfish' | 'weed';
export type DiffType = 'colour' | 'missing' | 'size' | 'position';

/** One flat shape. Scene units: the picture is 100 x 100; x, y is the centre and s the width of the shape. */
export interface Obj {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  s: number;
  c: number;
}
export interface Scene {
  theme: 'village' | 'sea';
  objs: Obj[];
}
export interface Diff {
  id: number;
  type: DiffType;
  kind: Kind;
  /** Where to draw the ring (centre in scene units) and its radius. */
  x: number;
  y: number;
  r: number;
  /** Panel that differs from the others. */
  panel: number;
}

export const PALETTE = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#fb923c', '#f472b6', '#14b8a6'];

// Visibility rules, also checked by the test.
export const MIN_SIZE = 12; // only shapes at least this wide may be changed
export const MIN_COLOUR_DIST = 120; // RGB distance between the old and new colour
export const MIN_SIZE_RATIO = 1.4; // bigger or smaller by at least this factor
export const MIN_MOVE = 12; // scene units (of 100)

export const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const colourDist = (a: number, b: number) => {
  const [p, q] = [hex(PALETTE[a]), hex(PALETTE[b])];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

const SPEC: Record<Kind, { size: [number, number]; y: [number, number] }> = {
  sun: { size: [17, 19], y: [14, 24] },
  cloud: { size: [20, 24], y: [12, 32] },
  house: { size: [20, 23], y: [64, 76] },
  tree: { size: [17, 22], y: [64, 78] },
  flower: { size: [12, 14], y: [78, 88] },
  fish: { size: [13, 17], y: [16, 72] },
  bubble: { size: [7, 9], y: [10, 80] },
  jelly: { size: [14, 17], y: [16, 56] },
  starfish: { size: [12, 14], y: [80, 90] },
  weed: { size: [13, 16], y: [78, 88] },
};
const MIX: Record<Scene['theme'], [Kind, number, number][]> = {
  village: [['sun', 1, 1], ['cloud', 2, 3], ['house', 2, 2], ['tree', 2, 3], ['flower', 2, 3]],
  sea: [['fish', 4, 5], ['bubble', 2, 3], ['jelly', 1, 2], ['starfish', 2, 2], ['weed', 2, 2]],
};
export const KIND_NAME: Record<Kind, string> = {
  house: 'house', tree: 'tree', sun: 'sun', cloud: 'cloud', flower: 'flower', fish: 'fish',
  bubble: 'bubble', jelly: 'jellyfish', starfish: 'starfish', weed: 'seaweed',
};

const radius = (o: Pick<Obj, 's'>) => o.s * 0.55;
const free = (o: Obj, others: Obj[]) =>
  o.x - radius(o) >= 4 && o.x + radius(o) <= 96 && others.every((q) => q.id === o.id || Math.hypot(q.x - o.x, q.y - o.y) >= radius(o) + radius(q) + 2.5);

function makeScene(r: R, theme: Scene['theme']): Scene {
  const objs: Obj[] = [];
  let id = 0;
  for (const [kind, lo, hi] of MIX[theme]) {
    const n = r.int(lo, hi);
    for (let i = 0; i < n; i++) {
      for (let attempt = 0; attempt < 80; attempt++) {
        const spec = SPEC[kind];
        const s = Math.round(r.int(spec.size[0] * 10, spec.size[1] * 10)) / 10;
        const o: Obj = { id, kind, s, x: Math.round(r.int(60, 940)) / 10, y: r.int(spec.y[0], spec.y[1]), c: r.int(0, PALETTE.length - 1) };
        if (free(o, objs)) {
          objs.push(o);
          id++;
          break;
        }
      }
    }
  }
  return { theme, objs };
}

const clone = (s: Scene): Scene => ({ theme: s.theme, objs: s.objs.map((o) => ({ ...o })) });

/** Applies `n` visible changes to a copy of the scene. `only` limits the types (the "what changed" puzzle). */
function changeScene(r: R, base: Scene, n: number, panel: number, types: DiffType[]): { scene: Scene; diffs: Diff[] } | null {
  const scene = clone(base);
  const diffs: Diff[] = [];
  const picks = r.shuffle(base.objs.filter((o) => o.s >= MIN_SIZE));
  if (picks.length < n) return null;
  // Spread the types: cycle through a shuffled list.
  const order = r.shuffle(types);
  for (let i = 0; i < n; i++) {
    const src = picks[i];
    const o = scene.objs.find((q) => q.id === src.id)!;
    const type = order[i % order.length];
    const ring = (x: number, y: number, s: number) => ({ id: o.id, type, kind: o.kind, x, y, r: Math.max(s, 12) * 0.62 + 2.5, panel });
    if (type === 'colour') {
      const options = PALETTE.map((_, c) => c).filter((c) => colourDist(c, o.c) >= MIN_COLOUR_DIST);
      o.c = r.pick(options);
      diffs.push(ring(o.x, o.y, o.s));
    } else if (type === 'missing') {
      scene.objs = scene.objs.filter((q) => q.id !== o.id);
      diffs.push(ring(o.x, o.y, o.s));
    } else if (type === 'size') {
      const grow = r.next() < 0.5;
      const old = o.s;
      o.s = Math.round(old * (grow ? 1.55 : 0.6) * 10) / 10;
      if (o.s < 8 || !free(o, scene.objs)) return null;
      diffs.push(ring(o.x, o.y, Math.max(old, o.s)));
    } else {
      const [ox, oy] = [o.x, o.y];
      let moved = false;
      for (let a = 0; a < 60 && !moved; a++) {
        const ang = r.next() * Math.PI * 2;
        const d = 13 + r.next() * 14;
        const y = Math.round((oy + Math.sin(ang) * d) * 10) / 10;
        const x = Math.round((ox + Math.cos(ang) * d) * 10) / 10;
        const spec = SPEC[o.kind];
        if (y < spec.y[0] || y > spec.y[1]) continue;
        const cand = { ...o, x, y };
        if (Math.hypot(x - ox, y - oy) >= MIN_MOVE && free(cand, scene.objs)) {
          o.x = x;
          o.y = y;
          moved = true;
        }
      }
      if (!moved) return null;
      diffs.push({ ...ring(ox, oy, o.s), r: Math.hypot(o.x - ox, o.y - oy) / 2 + o.s * 0.62 + 2.5, x: (ox + o.x) / 2, y: (oy + o.y) / 2 });
    }
  }
  return { scene, diffs };
}

export interface SpotParams {
  variant: 'count' | 'panel' | 'change-type';
  scenes: Scene[];
  diffs: Diff[];
  /** panel: index of the panel that differs from the other two. */
  odd: number;
  fact: string;
}

const ALL: DiffType[] = ['colour', 'missing', 'size', 'position'];
const TYPE_TEXT: Record<DiffType, [string, string]> = {
  colour: ['colour change', 'colour changes'],
  missing: ['missing object', 'missing objects'],
  size: ['size change', 'size changes'],
  position: ['moved object', 'moved objects'],
};
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const POS = ['Top left', 'Top right', 'Bottom'];

export function describe(diffs: Diff[]): string {
  const parts = ALL.map((t) => [t, diffs.filter((d) => d.type === t).length] as const)
    .filter(([, n]) => n)
    .map(([t, n]) => `${WORD[n]} ${TYPE_TEXT[t][n === 1 ? 0 : 1]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}

function sig(s: Scene) {
  let h = 0;
  for (const o of s.objs) for (const ch of `${o.kind}${o.x}${o.y}${o.s}${o.c}`) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

function generate(seed: number): Puzzle<SpotParams> {
  const r = rng(seed);
  const variant = r.pick<SpotParams['variant']>(['count', 'panel', 'change-type']);
  for (;;) {
    const theme = r.pick<Scene['theme']>(['village', 'sea']);
    const base = makeScene(r, theme);
    if (base.objs.length < 9 || base.objs.filter((o) => o.s >= MIN_SIZE).length < 7) continue;
    if (variant === 'panel') {
      const n = r.pick([1, 1, 2]);
      const odd = r.int(0, 2);
      const changed = changeScene(r, base, n, odd, ALL);
      if (!changed) continue;
      const scenes = [0, 1, 2].map((i) => (i === odd ? changed.scene : clone(base)));
      return {
        family: 'spot-diff',
        seed,
        key: `spot-diff:panel:${theme}:${sig(base)}:${odd}:${n}`,
        label: 'Which one changed?',
        question: 'Three pictures, but only two are identical. One has been changed. Which one is different?',
        options: POS,
        answerIndex: odd,
        answer: POS[odd],
        thinkSeconds: 8,
        stepCount: 3,
        params: { variant, scenes, diffs: changed.diffs, odd, fact: `The ${POS[odd].toLowerCase()} picture has ${describe(changed.diffs)}` },
      };
    }
    if (variant === 'count') {
      const n = r.int(3, 5);
      const changed = changeScene(r, base, n, 1, ALL);
      if (!changed) continue;
      const lo = Math.max(1, n - r.int(0, 2));
      const nums = [lo, lo + 1, lo + 2];
      const options = nums.map(String);
      return {
        family: 'spot-diff',
        seed,
        key: `spot-diff:count:${theme}:${sig(base)}:${n}`,
        label: 'How many differences?',
        question: 'These two pictures look the same, but they are not. How many differences are there?',
        options,
        answerIndex: nums.indexOf(n),
        answer: String(n),
        thinkSeconds: 9,
        stepCount: 3,
        params: { variant, scenes: [base, changed.scene], diffs: changed.diffs, odd: -1, fact: `${n} differences: ${describe(changed.diffs)}` },
      };
    }
    const type = r.pick(ALL);
    const changed = changeScene(r, base, 1, 1, [type]);
    if (!changed) continue;
    const NAMES: Record<DiffType, string> = { colour: 'A colour', missing: 'A missing object', size: 'A size', position: 'A moved object' };
    const options = r.shuffle([type, ...r.shuffle(ALL.filter((t) => t !== type)).slice(0, 2)]).map((t) => NAMES[t]);
    return {
      family: 'spot-diff',
      seed,
      key: `spot-diff:change-type:${theme}:${sig(base)}:${type}`,
      label: 'What changed?',
      question: 'These two pictures differ in exactly one way. What kind of change is it?',
      options,
      answerIndex: options.indexOf(NAMES[type]),
      answer: NAMES[type],
      thinkSeconds: 8,
      stepCount: 3,
      params: { variant, scenes: [base, changed.scene], diffs: changed.diffs, odd: -1, fact: `The ${KIND_NAME[changed.diffs[0].kind]}: ${TYPE_TEXT[type][0]}` },
    };
  }
}

function narrate(p: Puzzle<SpotParams>): Line[] {
  const { variant, diffs, odd } = p.params;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the circles.' };
  const end = 'Follow for a new puzzle every day.';
  if (variant === 'count') {
    const n = diffs.length;
    return [
      { id: 'h1', kind: 'hook', text: 'These two pictures look the same, but a few small details are different.' },
      { id: 'h2', kind: 'hook', text: 'How many differences can you find?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `There are ${WORD[n]} differences.` },
      { id: 's2', kind: 'step', step: 2, text: `That is ${describe(diffs)}.` },
      { id: 'f1', kind: 'final', text: `Scan one corner at a time, and check colours, sizes, positions and missing objects. ${end}` },
    ];
  }
  if (variant === 'panel') {
    const d = diffs.length;
    return [
      { id: 'h1', kind: 'hook', text: 'Here are three pictures. Two are exactly the same, and one has been changed.' },
      { id: 'h2', kind: 'hook', text: 'Which picture is the odd one out?' },
      run,
      { id: 's1', kind: 'step', step: 1, text: `The ${POS[odd].toLowerCase()} picture is different.` },
      { id: 's2', kind: 'step', step: 2, text: `It has ${describe(diffs)}, so ${d === 1 ? 'that one detail' : 'those details'} give it away.` },
      { id: 'f1', kind: 'final', text: `Compare two pictures first, and the third will tell you who is right. ${end}` },
    ];
  }
  const t = diffs[0].type;
  const k = KIND_NAME[diffs[0].kind];
  const detail: Record<DiffType, string> = {
    colour: `The ${k} has a different colour.`,
    missing: `The ${k} is gone from the second picture.`,
    size: `The ${k} is a different size.`,
    position: `The ${k} has moved to a new spot.`,
  };
  const headline: Record<DiffType, string> = {
    colour: 'A colour changed.',
    missing: 'An object is missing.',
    size: 'An object changed size.',
    position: 'An object moved.',
  };
  return [
    { id: 'h1', kind: 'hook', text: 'These two pictures differ in exactly one way.' },
    { id: 'h2', kind: 'hook', text: 'What kind of change is it?' },
    run,
    { id: 's1', kind: 'step', step: 1, text: headline[t] },
    { id: 's2', kind: 'step', step: 2, text: detail[t] },
    { id: 'f1', kind: 'final', text: `Look for colours, missing objects, sizes and positions, one at a time. ${end}` },
  ];
}

export const spotDiff: Family<SpotParams> = { id: 'spot-diff', generate, narrate };
