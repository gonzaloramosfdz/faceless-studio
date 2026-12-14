import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type CodeVariant = 'digits3' | 'digits4' | 'letters';
export interface Clue { guess: string; place: number; wrong: number }
export interface CodeParams {
  variant: CodeVariant;
  alphabet: string;
  length: number;
  clues: Clue[];
  code: string;
  fact: string;
}

const SETUP: Record<CodeVariant, { alphabet: string; length: number; noun: string; label: string; minClues: number; maxClues: number }> = {
  digits3: { alphabet: '0123456789', length: 3, noun: 'digit', label: 'Crack the 3-digit code', minClues: 4, maxClues: 5 },
  digits4: { alphabet: '0123456789', length: 4, noun: 'digit', label: 'Crack the 4-digit lock', minClues: 5, maxClues: 6 },
  letters: { alphabet: 'ABCDEFGH', length: 4, noun: 'letter', label: 'Crack the letter code', minClues: 5, maxClues: 6 },
};

/** Every code and guess uses different symbols, so feedback is easy to read. */
export function arrangements(alphabet: string, length: number): string[] {
  const out: string[] = [];
  const go = (acc: string) => {
    if (acc.length === length) { out.push(acc); return; }
    for (const ch of alphabet) if (!acc.includes(ch)) go(acc + ch);
  };
  go('');
  return out;
}
export function feedback(code: string, guess: string): { place: number; wrong: number } {
  let place = 0, wrong = 0;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === code[i]) place++;
    else if (code.includes(guess[i])) wrong++;
  }
  return { place, wrong };
}
export const fits = (c: Clue, code: string) => {
  const f = feedback(code, c.guess);
  return f.place === c.place && f.wrong === c.wrong;
};

const NUM = ['no', 'one', 'two', 'three', 'four'];
/** Full spoken clue, e.g. "one digit right and in place". */
export function clueWords(c: Clue, noun: string): string {
  const n = (k: number) => `${NUM[k]} ${noun}${k > 1 ? 's' : ''}`;
  if (!c.place && !c.wrong) return `no ${noun} is right`;
  if (c.place && !c.wrong) return `${n(c.place)} right and in place`;
  if (!c.place) return `${n(c.wrong)} right, wrong ${c.wrong > 1 ? 'places' : 'place'}`;
  return `${n(c.place)} right and in place, ${NUM[c.wrong]} right but in the wrong place`;
}
export const spoken = (s: string) => [...s].join(' ');

function build(seed: number): Puzzle<CodeParams> {
  const r = rng(seed);
  const variant = r.pick<CodeVariant>(['digits3', 'digits3', 'digits4', 'letters']);
  const { alphabet, length, noun, label, minClues, maxClues } = SETUP[variant];
  const all = arrangements(alphabet, length);
  for (let attempt = 0; attempt < 3000; attempt++) {
    const code = r.pick(all);
    let pool = all;
    const clues: Clue[] = [];
    while (pool.length > 1 && clues.length < maxClues) {
      // A random guess that narrows things; a mix of strong and weak clues keeps each puzzle different.
      let best: Clue | null = null;
      for (let k = 0; k < 14 && !best; k++) {
        const guess = r.pick(all);
        if (guess === code || clues.some((c) => c.guess === guess)) continue;
        const f = feedback(code, guess);
        const left = pool.filter((x) => { const g = feedback(x, guess); return g.place === f.place && g.wrong === f.wrong; }).length;
        if (left < pool.length) best = { guess, ...f };
      }
      if (!best) break;
      clues.push(best);
      pool = pool.filter((x) => fits(best!, x));
    }
    if (pool.length !== 1 || clues.length < minClues) continue;
    // Decoys: codes that break exactly one clue, so every option looks plausible.
    const broken = (c: string) => clues.filter((cl) => !fits(cl, c)).length;
    const near = all.filter((c) => c !== code && broken(c) === 1);
    const far = all.filter((c) => c !== code && broken(c) === 2);
    const decoyPool = near.length >= 2 ? near : [...near, ...far];
    if (decoyPool.length < 2) continue;
    const decoys = r.shuffle(decoyPool).slice(0, 2);
    const options = r.shuffle([code, ...decoys]);
    return {
      family: 'codebreak',
      seed,
      key: `codebreak:${variant}:${code}:${clues.map((c) => c.guess).join('.')}`,
      label,
      question: `${label}. Each clue is a guess and what it got right. Which code fits every clue?`,
      options,
      answerIndex: options.indexOf(code),
      answer: code,
      thinkSeconds: 12,
      stepCount: 3,
      params: { variant, alphabet, length, clues, code, fact: `The code is ${code}` },
    };
  }
  throw new Error(`codebreak: no puzzle for seed ${seed}`);
}

function narrate(p: Puzzle<CodeParams>): Line[] {
  const { variant, clues, code, length } = p.params;
  const { noun } = SETUP[variant];
  const say = (c: Clue, i: number) => `Clue ${i + 1}: ${spoken(c.guess)}, ${clueWords(c, noun)}.`;
  const half = Math.ceil(clues.length / 2);
  const lead = variant === 'letters' ? 'Crack the four letter code.' : `Crack the ${length} digit code.`;
  const firstClue = clues[0], lastClue = clues[clues.length - 1];
  void firstClue; void lastClue;
  const opts = p.options!.map(spoken);
  return [
    { id: 'h1', kind: 'hook', text: `${lead} ${clues.slice(0, half).map(say).join(' ')}` },
    { id: 'h2', kind: 'hook', text: `${clues.slice(half).map((c, i) => say(c, i + half)).join(' ')} Is it ${opts[0]}, ${opts[1]}, or ${opts[2]}?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your guess. Now watch the clues cross out the wrong digits.'.replace('digits', variant === 'letters' ? 'letters' : 'digits') },
    { id: 's1', kind: 'step', step: 1, text: `The code is ${spoken(code)}.` },
    { id: 's2', kind: 'step', step: 2, text: `Only ${spoken(code)} fits all ${clues.length} clues, and every other code breaks at least one.` },
    { id: 'f1', kind: 'final', text: 'Test each clue against each option. Follow for a new puzzle every day.' },
  ];
}

export const codebreak: Family<CodeParams> = { id: 'codebreak', generate: build, narrate };
