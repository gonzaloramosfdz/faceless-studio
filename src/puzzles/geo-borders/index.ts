import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { byId, countries, neighbours } from '../geo-data';

export interface GeoBordersParams {
  variant: 'more' | 'count' | 'most-of-three' | 'shared';
  /** more: [A, B]. count: [X]. most-of-three: three countries. shared: [A, B] (the answer is in `answerId`). */
  ids: string[];
  answerId?: string;
  fact: string;
}

const subjects = () => countries.filter((c) => c.borders && c.borders.length >= 2);
const names = (xs: { name: string }[]) => (xs.length < 2 ? xs.map((x) => x.name).join('') : `${xs.slice(0, -1).map((x) => x.name).join(', ')} and ${xs[xs.length - 1].name}`);
const nOf = (id: string) => byId[id].borders!.length;
const plural = (n: number) => `${n} ${n === 1 ? 'country' : 'countries'}`;

function more(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoBordersParams> {
  const S = subjects();
  for (let t = 0; t < 1000; t++) {
    const a = r.pick(S), b = r.pick(S);
    if (a.id === b.id || Math.abs(a.borders!.length - b.borders!.length) < 2) continue;
    const win = a.borders!.length > b.borders!.length ? a : b;
    const options = r.shuffle([a.name, b.name, 'Same number']);
    return {
      family: 'geo-borders',
      seed,
      key: `geo-borders:more:${a.id}:${b.id}`,
      label: 'More neighbours?',
      question: `Which country shares a land border with more countries: ${a.name} or ${b.name}?`,
      options,
      answerIndex: options.indexOf(win.name),
      answer: win.name,
      thinkSeconds: 6,
      stepCount: 3,
      params: { variant: 'more', ids: [a.id, b.id], fact: `${a.name}: ${a.borders!.length} land neighbours, ${b.name}: ${b.borders!.length} land neighbours` },
    };
  }
  throw new Error('no pair');
}

function count(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoBordersParams> {
  const c = r.pick(subjects().filter((x) => x.borders!.length >= 3));
  const n = c.borders!.length;
  const wrong = n >= 5 ? [n - 2, n + 2] : [n - 2 >= 1 ? n - 2 : n + 4, n + 2];
  const options = r.shuffle([n, ...wrong].map(String));
  return {
    family: 'geo-borders',
    seed,
    key: `geo-borders:count:${c.id}`,
    label: 'How many neighbours?',
    question: `How many countries share a land border with ${c.name}?`,
    options,
    answerIndex: options.indexOf(String(n)),
    answer: String(n),
    thinkSeconds: 7,
    stepCount: 3,
    params: { variant: 'count', ids: [c.id], fact: `${c.name} has ${n} land neighbours` },
  };
}

function mostOfThree(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoBordersParams> {
  const S = subjects();
  for (let t = 0; t < 3000; t++) {
    const three = [r.pick(S), r.pick(S), r.pick(S)];
    if (new Set(three.map((c) => c.id)).size < 3) continue;
    const ns = three.map((c) => c.borders!.length).sort((x, y) => y - x);
    if (ns[0] - ns[1] < 2 || ns[1] === ns[2]) continue;
    const win = three.reduce((a, b) => (b.borders!.length > a.borders!.length ? b : a));
    return {
      family: 'geo-borders',
      seed,
      key: `geo-borders:most-of-three:${three.map((c) => c.id).join(':')}`,
      label: 'Most neighbours?',
      question: `Which of these has the most land neighbours: ${three[0].name}, ${three[1].name} or ${three[2].name}?`,
      options: three.map((c) => c.name),
      answerIndex: three.indexOf(win),
      answer: win.name,
      thinkSeconds: 6,
      stepCount: 3,
      params: { variant: 'most-of-three', ids: three.map((c) => c.id), fact: three.map((c) => `${c.name}: ${c.borders!.length} land neighbours`).join(', ') },
    };
  }
  throw new Error('no triple');
}

let sharedCache: { a: string; b: string; c: string }[] | null = null;
function sharedPairs() {
  if (sharedCache) return sharedCache;
  const S = subjects();
  const out: { a: string; b: string; c: string }[] = [];
  for (const a of S)
    for (const b of S) {
      if (a.id >= b.id || a.borders!.includes(b.id)) continue;
      const both = a.borders!.filter((x) => b.borders!.includes(x));
      if (both.length === 1) out.push({ a: a.id, b: b.id, c: both[0] });
    }
  return (sharedCache = out);
}

function shared(seed: number, r: ReturnType<typeof rng>): Puzzle<GeoBordersParams> {
  const { a, b, c } = r.pick(sharedPairs());
  const [A, B] = r.shuffle([byId[a], byId[b]]);
  // Decoys border one of the two but not both, so each is plausible and wrong.
  const decoyPool = [...new Set([...A.borders!, ...B.borders!])].filter((id) => id !== c && !(A.borders!.includes(id) && B.borders!.includes(id)));
  const decoys = r.shuffle(decoyPool).slice(0, 2);
  const options = r.shuffle([c, ...decoys].map((id) => byId[id].name));
  return {
    family: 'geo-borders',
    seed,
    key: `geo-borders:shared:${A.id}:${B.id}`,
    label: 'Which borders both?',
    question: `Which country shares a land border with both ${A.name} and ${B.name}?`,
    options,
    answerIndex: options.indexOf(byId[c].name),
    answer: byId[c].name,
    thinkSeconds: 7,
    stepCount: 3,
    params: { variant: 'shared', ids: [A.id, B.id], answerId: c, fact: `${byId[c].name} touches both ${A.name} and ${B.name}` },
  };
}

function generate(seed: number): Puzzle<GeoBordersParams> {
  const r = rng(seed);
  return r.pick([more, count, mostOfThree, shared])(seed, r);
}

const end = 'Follow for a new map puzzle every day.';

function narrate(p: Puzzle<GeoBordersParams>): Line[] {
  const { variant } = p.params;
  const cs = p.params.ids.map((id) => byId[id]);
  const run = (text: string): Line => ({ id: 's0', kind: 'step', step: 0, text });
  const list = (c: (typeof cs)[number]) => names(neighbours(c));
  if (variant === 'more') {
    const [a, b] = cs;
    const win = nOf(a.id) > nOf(b.id) ? a : b;
    const lose = win === a ? b : a;
    return [
      { id: 'h1', kind: 'hook', text: `Count the countries you could walk into from ${a.name}, and from ${b.name}, without crossing any water.` },
      { id: 'h2', kind: 'hook', text: 'Which one has more land neighbours?' },
      run('Lock in your answer. Now watch the neighbours light up one by one.'),
      { id: 's1', kind: 'step', step: 1, text: `${win.name} does, with ${nOf(win.id)} neighbours against ${nOf(lose.id)} neighbours for ${lose.name}.` },
      { id: 's2', kind: 'step', step: 2, text: `${win.name} borders ${list(win)}. ${lose.name} borders ${list(lose)}.` },
      { id: 'f1', kind: 'final', text: `Count the shared borders, not the size of the country. ${end}` },
    ];
  }
  if (variant === 'count') {
    const [c] = cs;
    return [
      { id: 'h1', kind: 'hook', text: `Pick any country that touches ${c.name} on land.` },
      { id: 'h2', kind: 'hook', text: `How many countries share a land border with ${c.name}?` },
      run('Lock in your answer. Now watch the neighbours light up one by one.'),
      { id: 's1', kind: 'step', step: 1, text: `${plural(nOf(c.id))}.` },
      { id: 's2', kind: 'step', step: 2, text: `${c.name} borders ${list(c)}.` },
      { id: 'f1', kind: 'final', text: `${nOf(c.id)} neighbours, counted from the map data. ${end}` },
    ];
  }
  if (variant === 'most-of-three') {
    const ranked = [...cs].sort((x, y) => nOf(y.id) - nOf(x.id));
    return [
      { id: 'h1', kind: 'hook', text: `Here are ${cs[0].name}, ${cs[1].name} and ${cs[2].name}.` },
      { id: 'h2', kind: 'hook', text: 'Which one has the most land neighbours?' },
      run('Lock in your answer. Now watch each one count its neighbours.'),
      { id: 's1', kind: 'step', step: 1, text: `${ranked[0].name} does, with ${nOf(ranked[0].id)} neighbours.` },
      { id: 's2', kind: 'step', step: 2, text: `${ranked[1].name} has ${nOf(ranked[1].id)} neighbours and ${ranked[2].name} has ${nOf(ranked[2].id)} neighbours. ${ranked[0].name} borders ${list(ranked[0])}.` },
      { id: 'f1', kind: 'final', text: `More borders means more neighbours to trade and travel with. ${end}` },
    ];
  }
  const [a, b] = cs;
  const c = byId[p.params.answerId!];
  return [
    { id: 'h1', kind: 'hook', text: `${a.name} and ${b.name} do not touch each other, but one country sits next to both.` },
    { id: 'h2', kind: 'hook', text: 'Which country shares a land border with both?' },
    run('Lock in your answer. Now watch the two neighbour lists meet.'),
    { id: 's1', kind: 'step', step: 1, text: `${c.name}.` },
    { id: 's2', kind: 'step', step: 2, text: `${a.name} borders ${list(a)}. ${b.name} borders ${list(b)}. Only ${c.name} is on both lists.` },
    { id: 'f1', kind: 'final', text: `${c.name} is the link between them. ${end}` },
  ];
}

export const geoBorders: Family<GeoBordersParams> = { id: 'geo-borders', generate, narrate };
