import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type GaltonVariant = 'most' | 'middle' | 'tilt' | 'bumper';
export interface Bumper { row: number; col: number; dir: 0 | 1 }
export interface GaltonParams {
  variant: GaltonVariant;
  rows: number;
  balls: number;
  /** Chance that a ball goes right at an ordinary peg. */
  pRight: number;
  bumper: Bumper | null;
  /** Seed of the ball-path generator (see `simulate`). */
  simSeed: number;
  /** paths[i][r] = 0 left / 1 right for ball i at row r (after any bumper). */
  paths: number[][];
  /** Balls per bin, bins numbered 0..rows left to right. */
  bins: number[];
  /** The bins the answer talks about: the winner (most, tilt, bumper) or the middle three. */
  focus: number[];
  fact: string;
}

/** Exact rule: ball i draws one number from `rng(simSeed)` per row, in ball order then row order, always
 *  (even when a bumper overrides it). It goes right when the draw is below pRight.
 *  A ball that stands on the bumper peg (row, number of rights so far = col) is sent in the bumper direction. */
export function simulate(simSeed: number, rows: number, balls: number, pRight: number, bumper: Bumper | null) {
  const r = rng(simSeed);
  const paths: number[][] = [];
  const bins = Array.from({ length: rows + 1 }, () => 0);
  for (let i = 0; i < balls; i++) {
    let k = 0;
    const path: number[] = [];
    for (let row = 0; row < rows; row++) {
      let d: number = r.next() < pRight ? 1 : 0;
      if (bumper && bumper.row === row && bumper.col === k) d = bumper.dir;
      path.push(d);
      k += d;
    }
    paths.push(path);
    bins[k]++;
  }
  return { paths, bins };
}

const num = (n: number) => `Bin ${n + 1}`;

function generate(seed: number): Puzzle<GaltonParams> {
  const r = rng(seed);
  const variant = r.pick<GaltonVariant>(['most', 'middle', 'tilt', 'bumper', 'most', 'middle']);
  for (let attempt = 0; attempt < 5000; attempt++) {
    const rows = variant === 'middle' ? r.pick([6, 8]) : r.int(6, 8);
    const balls = r.int(24, 32);
    const pRight = variant === 'tilt' ? r.pick([0.3, 0.35, 0.65, 0.7]) : 0.5;
    const bumper: Bumper | null = variant === 'bumper' ? { row: r.int(1, 3), col: 0, dir: r.pick<0 | 1>([0, 1]) } : null;
    if (bumper) bumper.col = r.int(0, bumper.row);
    const simSeed = seed * 1000 + attempt;
    const { paths, bins } = simulate(simSeed, rows, balls, pRight, bumper);
    const B = rows + 1;
    const mid = Math.floor(B / 2);
    const sortedBins = [...bins].sort((a, b) => b - a);
    const base = { family: 'galton', seed, thinkSeconds: 8, stepCount: 3 };
    const tiltTxt = pRight > 0.5 ? 'right' : 'left';
    if (variant === 'middle') {
      const focus = [mid - 1, mid, mid + 1];
      const ans = focus.reduce((s, i) => s + bins[i], 0);
      const opts = new Set<number>([ans]);
      let guard = 0;
      while (opts.size < 3 && guard++ < 50) {
        const x = ans + r.pick([-7, -5, -4, -3, -2, 2, 3, 4, 5, 7]);
        if (x >= 1 && x <= balls) opts.add(x);
      }
      if (opts.size < 3) continue;
      const options = r.shuffle([...opts]);
      return {
        ...base,
        key: `galton:middle:${rows}r${balls}b:${simSeed}`,
        label: 'How many land in the middle?',
        question: `${balls} balls fall through ${rows} rows of pegs. At every peg a ball goes left or right by chance. How many balls land in the middle three bins?`,
        options: options.map(String),
        answerIndex: options.indexOf(ans),
        answer: String(ans),
        params: { variant, rows, balls, pRight, bumper, simSeed, paths, bins, focus, fact: `Middle three bins: ${focus.map((i) => bins[i]).join(' + ')} = ${ans} of ${balls}` },
      };
    }
    if (sortedBins[0] - sortedBins[1] < 2) continue;
    const win = bins.indexOf(sortedBins[0]);
    const centre = mid;
    const pool = r.shuffle(Array.from({ length: B }, (_, i) => i).filter((i) => i !== win));
    const ds: number[] = [];
    if (centre !== win) ds.push(centre);
    for (const i of pool) if (ds.length < 2 && !ds.includes(i)) ds.push(i);
    const optionsIdx = r.shuffle([win, ...ds.slice(0, 2)]);
    const tilt = variant === 'tilt' ? ` The board is tilted: each ordinary peg sends a ball ${tiltTxt} ${Math.round((tiltTxt === 'right' ? pRight : 1 - pRight) * 100)} percent of the time.` : '';
    const bump = bumper ? ` One red peg always kicks the ball ${bumper.dir ? 'right' : 'left'}.` : '';
    return {
      ...base,
      key: `galton:${variant}:${rows}r${balls}b:${simSeed}`,
      label: 'Which bin wins?',
      question: `${balls} balls fall through ${rows} rows of pegs, going left or right by chance at each peg.${tilt}${bump} Bins are numbered 1 to ${B} from the left. Which bin gets the most balls?`,
      options: optionsIdx.map(num),
      answerIndex: optionsIdx.indexOf(win),
      answer: num(win),
      params: { variant, rows, balls, pRight, bumper, simSeed, paths, bins, focus: [win], fact: `${num(win)} wins with ${bins[win]} of ${balls} balls` },
    };
  }
  throw new Error(`galton: no puzzle for seed ${seed}`);
}

function narrate(p: Puzzle<GaltonParams>): Line[] {
  const { variant, rows, balls, pRight, bumper, bins, focus } = p.params;
  const B = rows + 1;
  const mid = Math.floor(B / 2);
  const win = focus[0];
  const intro = `${balls} balls fall through ${rows} rows of pegs. At every peg, a ball goes left or right.`;
  let hook2: string;
  if (variant === 'middle') hook2 = 'How many balls land in the middle three bins?';
  else if (variant === 'tilt') hook2 = `But the board is tilted: a ball goes ${pRight > 0.5 ? 'right' : 'left'} more often. Which bin gets the most balls?`;
  else if (variant === 'bumper') hook2 = `One red peg always kicks the ball ${bumper!.dir ? 'right' : 'left'}. Which bin gets the most balls?`;
  else hook2 = 'Which bin gets the most balls?';
  const ans = variant === 'middle' ? `${p.answer} of the ${balls} balls land in the middle three bins.` : `${num(win)} gets the most, with ${bins[win]} balls.`;
  let why: string;
  if (variant === 'middle') why = 'Paths that zigzag end near the middle, and there are many more of them than paths that always go one way.';
  else if (variant === 'tilt') why = `The tilt pushes the pile ${pRight > 0.5 ? 'right' : 'left'}, so the peak moves away from the middle.`;
  else if (variant === 'bumper') why = `The red peg forces a ${bumper!.dir ? 'right' : 'left'} turn every time, which shifts the pile to that side.`;
  else why = win === mid ? 'Most paths zigzag back to the middle, so the middle bin collects the most.' : 'The middle is only the most likely bin, and this time luck piled balls up elsewhere.';
  return [
    { id: 'h1', kind: 'hook', text: intro },
    { id: 'h2', kind: 'hook', text: hook2 },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the balls fall.' },
    { id: 's1', kind: 'step', step: 1, text: ans },
    { id: 's2', kind: 'step', step: 2, text: why },
    { id: 'f1', kind: 'final', text: 'The pile is chance, but the shape is not. Follow for a new puzzle every day.' },
  ];
}

export const galton: Family<GaltonParams> = { id: 'galton', generate, narrate };
