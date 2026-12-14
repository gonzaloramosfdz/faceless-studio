import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import WORDS from './words.json';

export type WordVariant = 'scramble' | 'make';
export interface WordParams {
  variant: WordVariant;
  /** Tiles in their shown (mixed) order. */
  tiles: string;
  word: string;
  /** order[slot] = index of the tile that ends in that slot of the answer word. */
  order: number[];
  /** Why the wrong options fail, one short clause each. */
  why: string;
  fact: string;
}

export const WORD_LIST: string[] = WORDS;
const SET = new Set(WORD_LIST);
export const sig = (w: string) => [...w].sort().join('');
const count = (s: string) => { const m: Record<string, number> = {}; for (const c of s) m[c] = (m[c] ?? 0) + 1; return m; };
/** Letters of `word` that the tiles cannot supply (with repeats), or [] when the word can be made. */
export function shortBy(tiles: string, word: string): string[] {
  const have = count(tiles), out: string[] = [];
  for (const c of word) { if ((have[c] ?? 0) > 0) have[c]--; else out.push(c); }
  return out;
}
const spaced = (s: string) => [...s.toUpperCase()].join(' ');
const ALPHA = 'abcdefghijklmnopqrstuvwxyz';

function build(seed: number): Puzzle<WordParams> {
  const r = rng(seed);
  const variant = r.pick<WordVariant>(['scramble', 'scramble', 'make']);
  for (let attempt = 0; attempt < 2000; attempt++) {
    const word = r.pick(WORD_LIST);
    if (variant === 'make' && word.length > 6) continue;
    let tiles: string;
    if (variant === 'scramble') {
      tiles = r.shuffle([...word]).join('');
      if (tiles === word) continue;
    } else {
      const extra = r.int(2, 3);
      const add: string[] = [];
      while (add.length < extra) { const c = r.pick([...ALPHA]); if (!add.includes(c) && !word.includes(c)) add.push(c); }
      tiles = r.shuffle([...word, ...add]).join('');
    }
    let decoys: string[];
    if (variant === 'scramble') {
      // Same length, close to the tiles: share most letters but cannot be spelled.
      const near = WORD_LIST.filter((w) => w !== word && w.length === word.length && shortBy(tiles, w).length === 1);
      const rest = WORD_LIST.filter((w) => w !== word && w.length === word.length && shortBy(tiles, w).length === 2);
      const pool = near.length >= 2 ? near : [...near, ...rest];
      if (pool.length < 2) continue;
      decoys = r.shuffle(pool).slice(0, 2);
    } else {
      const pool = WORD_LIST.filter((w) => w !== word && w.length >= 4 && w.length <= 7 && shortBy(tiles, w).length === 1);
      if (pool.length < 2) continue;
      decoys = r.shuffle(pool).slice(0, 2);
    }
    // order: tile index for each slot
    const taken = new Set<number>();
    const order = [...word].map((c) => { const i = [...tiles].findIndex((t, k) => t === c && !taken.has(k)); taken.add(i); return i; });
    const options = r.shuffle([word, ...decoys]);
    const missing = (w: string) => {
      const lack = shortBy(tiles, w);
      if (lack.length > 1) return `${lack.length} letters the tiles lack`;
      const L = lack[0].toUpperCase();
      return tiles.includes(lack[0]) ? `one more ${L}` : `${'AEIOUFHLMNRSX'.includes(L) && !'FHLMNRSX'.includes(L) ? 'an' : 'FHLMNRSX'.includes(L) ? 'an' : 'a'} ${L}`;
    };
    const why = `${decoys[0]} needs ${missing(decoys[0])}, so it fails`;
    const q = variant === 'scramble'
      ? `Unscramble these letters: ${spaced(tiles)}. Which word do they spell?`
      : `Which of these words can you spell using the letters ${spaced(tiles)}? Each tile once.`;
    return {
      family: 'unscramble',
      seed,
      key: `unscramble:${variant}:${word}:${tiles}`,
      label: variant === 'scramble' ? 'Unscramble the word' : 'Which word can you make?',
      question: q,
      options,
      answerIndex: options.indexOf(word),
      answer: word,
      thinkSeconds: 8,
      stepCount: 3,
      params: { variant, tiles, word, order, why, fact: variant === 'scramble' ? `${spaced(tiles)} = ${word.toUpperCase()}` : `${word.toUpperCase()} fits the tiles` },
    };
  }
  throw new Error(`unscramble: no puzzle for seed ${seed}`);
}

function narrate(p: Puzzle<WordParams>): Line[] {
  const { variant, tiles, word, why } = p.params;
  const o = p.options!;
  const spare = tiles.length - word.length;
  return [
    { id: 'h1', kind: 'hook', text: variant === 'scramble' ? `Unscramble these letters: ${spaced(tiles)}.` : `Here are ${tiles.length} letter tiles: ${spaced(tiles)}.` },
    { id: 'h2', kind: 'hook', text: variant === 'scramble' ? `Is the word ${o[0]}, ${o[1]}, or ${o[2]}?` : `Which word can you spell with them: ${o[0]}, ${o[1]}, or ${o[2]}? Each tile once.` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the letters move.' },
    { id: 's1', kind: 'step', step: 1, text: `The word is ${word}, spelled ${spaced(word)}.` },
    { id: 's2', kind: 'step', step: 2, text: variant === 'scramble' ? `All ${tiles.length} letters fit it exactly. ${why[0].toUpperCase()}${why.slice(1)}.` : `It uses ${word.length} of the tiles and leaves ${spare} spare. ${why[0].toUpperCase()}${why.slice(1)}.` },
    { id: 'f1', kind: 'final', text: 'Look for common endings and letter pairs first. Follow for a new puzzle every day.' },
  ];
}

export const unscramble: Family<WordParams> = { id: 'unscramble', generate: build, narrate };
void SET;
