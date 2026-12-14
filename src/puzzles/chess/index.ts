import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export type ChessVariant = 'mate-white' | 'mate-black' | 'not-mate';
export type Color = 'w' | 'b';
export type Kind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
/** Square index: rank * 8 + file, a1 = 0, h8 = 63. */
export type Cell = string | null; // 'wK', 'bP', ...
export interface Move { from: number; to: number }
export interface ChessParams {
  variant: ChessVariant;
  mover: Color;
  /** Pieces as "wKe1" strings (colour, kind, square). */
  pieces: string[];
  /** The three moves shown, in option order. */
  moves: Move[];
  /** The move the answer is about. */
  answerMove: Move;
  /** not-mate only: a legal reply that shows the king survives (null for stalemate). */
  reply: Move | null;
  /** Mate position: square of the mated king; not-mate: king of the side that survives. */
  kingSq: number;
  checkers: number[];
  reason: string;
  fact: string;
}

export const sqName = (s: number) => 'abcdefgh'[s % 8] + (Math.floor(s / 8) + 1);
export const sqOf = (n: string) => 'abcdefgh'.indexOf(n[0]) + 8 * (Number(n[1]) - 1);
export const KIND_NAME: Record<Kind, string> = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn' };

export function parse(pieces: string[]): Cell[] {
  const b: Cell[] = Array(64).fill(null);
  for (const p of pieces) b[sqOf(p.slice(2))] = p.slice(0, 2);
  return b;
}

const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Is `sq` attacked by any piece of colour `by`? */
export function attacked(b: Cell[], sq: number, by: Color): boolean {
  const f = sq % 8, r = Math.floor(sq / 8);
  const at = (df: number, dr: number) => {
    const nf = f + df, nr = r + dr;
    return nf < 0 || nf > 7 || nr < 0 || nr > 7 ? undefined : b[nr * 8 + nf];
  };
  for (const [df, dr] of KN) if (at(df, dr) === by + 'N') return true;
  for (const [df, dr] of KG) if (at(df, dr) === by + 'K') return true;
  const pr = by === 'w' ? -1 : 1; // a white pawn attacks upward, so it sits one rank below the target
  for (const df of [-1, 1]) if (at(df, pr) === by + 'P') return true;
  for (const [dirs, kinds] of [[DIAG, 'BQ'], [ORTH, 'RQ']] as const) {
    for (const [df, dr] of dirs) {
      for (let k = 1; k < 8; k++) {
        const c = at(df * k, dr * k);
        if (c === undefined) break;
        if (c === null) continue;
        if (c[0] === by && kinds.includes(c[1])) return true;
        break;
      }
    }
  }
  return false;
}

const findKing = (b: Cell[], c: Color) => b.indexOf(c + 'K');
export const inCheck = (b: Cell[], c: Color) => attacked(b, findKing(b, c), c === 'w' ? 'b' : 'w');

function pseudo(b: Cell[], c: Color): Move[] {
  const out: Move[] = [];
  for (let s = 0; s < 64; s++) {
    const cell = b[s];
    if (!cell || cell[0] !== c) continue;
    const f = s % 8, r = Math.floor(s / 8), k = cell[1] as Kind;
    const tryTo = (nf: number, nr: number, mode: 'any' | 'move' | 'capture') => {
      if (nf < 0 || nf > 7 || nr < 0 || nr > 7) return false;
      const t = b[nr * 8 + nf];
      if (mode === 'move' && t) return false;
      if (mode === 'capture' && (!t || t[0] === c)) return false;
      if (t && t[0] === c) return false;
      out.push({ from: s, to: nr * 8 + nf });
      return !t;
    };
    if (k === 'N') for (const [df, dr] of KN) tryTo(f + df, r + dr, 'any');
    else if (k === 'K') for (const [df, dr] of KG) tryTo(f + df, r + dr, 'any');
    else if (k === 'P') {
      const d = c === 'w' ? 1 : -1;
      if (!b[(r + d) * 8 + f] && r + d >= 0 && r + d <= 7) {
        tryTo(f, r + d, 'move');
        if (r === (c === 'w' ? 1 : 6) && !b[(r + 2 * d) * 8 + f]) tryTo(f, r + 2 * d, 'move');
      }
      for (const df of [-1, 1]) tryTo(f + df, r + d, 'capture');
    } else {
      const dirs = k === 'B' ? DIAG : k === 'R' ? ORTH : [...DIAG, ...ORTH];
      for (const [df, dr] of dirs) for (let n = 1; n < 8; n++) if (!tryTo(f + df * n, r + dr * n, 'any')) break;
    }
  }
  return out;
}

export function play(b: Cell[], m: Move): Cell[] {
  const n = [...b];
  n[m.to] = n[m.from];
  n[m.from] = null;
  return n;
}
export function legalMoves(b: Cell[], c: Color): Move[] {
  return pseudo(b, c).filter((m) => !inCheck(play(b, m), c));
}
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const isMate = (b: Cell[], m: Move, mover: Color) => {
  const a = play(b, m);
  return inCheck(a, other(mover)) && legalMoves(a, other(mover)).length === 0;
};

export function moveText(b: Cell[], m: Move, mover: Color): string {
  const k = b[m.from]![1] as Kind;
  const twin = legalMoves(b, mover).some((x) => x.to === m.to && x.from !== m.from && b[x.from] === b[m.from]);
  return twin ? `${KIND_NAME[k]} on ${sqName(m.from)} to ${sqName(m.to)}` : `${KIND_NAME[k]} to ${sqName(m.to)}`;
}

const rankOf = (s: number) => Math.floor(s / 8);
const dist = (a: number, c: number) => Math.max(Math.abs((a % 8) - (c % 8)), Math.abs(rankOf(a) - rankOf(c)));

function randomPosition(r: ReturnType<typeof rng>, mover: Color): Cell[] | null {
  const b: Cell[] = Array(64).fill(null);
  const free = () => {
    for (let i = 0; i < 40; i++) {
      const s = r.int(0, 63);
      if (!b[s]) return s;
    }
    return -1;
  };
  const edge = () => {
    const f = r.pick([0, 7, r.int(0, 7), r.int(0, 7)]);
    const rk = r.pick([0, 7, r.int(0, 7)]);
    return r.next() < 0.5 ? (r.next() < 0.5 ? 0 : 7) * 8 + f : rk * 8 + (r.next() < 0.5 ? 0 : 7);
  };
  const foe = other(mover);
  const ek = edge();
  b[ek] = foe + 'K';
  let mk = free();
  if (mk < 0 || dist(mk, ek) < 3) mk = (ek + 8 * 3 + 3) % 64;
  if (b[mk] || dist(mk, ek) < 2) return null;
  b[mk] = mover + 'K';
  const put = (c: Color, k: Kind) => {
    const s = free();
    if (s < 0) return;
    const rk = rankOf(s);
    if (k === 'P' && (rk === 0 || rk === 7 || rk === 6 || rk === 1)) return;
    b[s] = c + k;
  };
  const strong: Kind[] = ['Q', 'R', 'R', 'B', 'N', 'N', 'P'];
  const n = r.int(2, 4);
  for (let i = 0; i < n; i++) put(mover, r.pick(strong));
  const m = r.int(0, 3);
  for (let i = 0; i < m; i++) put(foe, r.pick(['P', 'P', 'R', 'B', 'N']));
  return b;
}

function build(seed: number): Puzzle<ChessParams> {
  const r = rng(seed);
  const variant = r.pick<ChessVariant>(['mate-white', 'mate-white', 'mate-black', 'mate-black', 'not-mate', 'not-mate']);
  const mover: Color = variant === 'mate-white' ? 'w' : variant === 'mate-black' ? 'b' : r.pick<Color>(['w', 'b']);
  const foe = other(mover);
  for (let attempt = 0; attempt < 400000; attempt++) {
    const b = randomPosition(r, mover);
    if (!b || inCheck(b, foe) || inCheck(b, mover)) continue;
    const legal = legalMoves(b, mover);
    const mates = legal.filter((m) => isMate(b, m, mover));
    if (variant === 'not-mate' ? mates.length < 2 : mates.length !== 1) continue;
    const gives = (m: Move) => inCheck(play(b, m), foe);
    const rest = legal.filter((m) => !mates.includes(m));
    // Distractors must read differently from each other.
    const text = (m: Move) => moveText(b, m, mover);
    const used = new Set<string>();
    const take = (pool: Move[], n: number) => {
      const out: Move[] = [];
      for (const m of r.shuffle(pool)) {
        if (out.length >= n) break;
        if (used.has(text(m))) continue;
        used.add(text(m));
        out.push(m);
      }
      return out;
    };
    let shown: Move[];
    let answerMove: Move;
    if (variant === 'not-mate') {
      const twoMates = take(mates, 2);
      const checks = rest.filter(gives);
      const nm = take(checks.length ? checks : rest, 1);
      if (twoMates.length < 2 || !nm.length) continue;
      answerMove = nm[0];
      shown = [...twoMates, answerMove];
    } else {
      answerMove = mates[0];
      used.add(text(answerMove));
      const checks = take(rest.filter(gives), 2);
      const more = take(rest, 2 - checks.length);
      shown = [answerMove, ...checks, ...more];
      if (shown.length !== 3) continue;
    }
    shown = r.shuffle(shown);
    const answerIndex = shown.indexOf(answerMove);
    const after = play(b, answerMove);
    const fk = findKing(after, foe);
    const checkers: number[] = [];
    for (let s = 0; s < 64; s++) {
      if (after[s]?.[0] !== mover || after[s]![1] === 'K') continue;
      // A checker still attacks the king when it is the only piece of its side left on the board.
      const solo = after.map((c, i) => (c && c[0] === mover && i !== s ? null : c));
      if (attacked(solo, fk, mover)) checkers.push(s);
    }
    let reason: string, fact: string, reply: Move | null = null;
    const text0 = text(answerMove);
    if (variant !== 'not-mate') {
      const own = KG.filter(([df, dr]) => {
        const nf = (fk % 8) + df, nr = rankOf(fk) + dr;
        return nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && after[nr * 8 + nf]?.[0] === foe;
      }).length;
      const cname = (s: number) => KIND_NAME[after[s]![1] as Kind].toLowerCase();
      if (checkers.length >= 2) reason = 'It is a double check, so the king must move, and every square it could use is covered.';
      else if (after[checkers[0]]?.[1] === 'N') reason = 'Nothing can capture or block a knight check, and the king has no safe square.';
      else if (own > 0) reason = `The ${cname(checkers[0])} gives check, and the king is boxed in by its own pieces.`;
      else reason = `The ${cname(checkers[0])} gives check, and the king has no safe square and no piece can help.`;
      fact = `${text0} is checkmate`;
    } else {
      const replies = legalMoves(after, foe);
      reply = replies.length ? replies[0] : null;
      const chk = inCheck(after, foe);
      reason = reply
        ? chk ? 'It gives check, but the king can escape, so it is not checkmate.' : 'It does not even give check, so it is not checkmate.'
        : 'The king has no moves but is not in check, which is a stalemate, not checkmate.';
      fact = `${text0} is not checkmate`;
    }
    const kingSq = fk;
    const pieces: string[] = [];
    b.forEach((c, s) => { if (c) pieces.push(c + sqName(s)); });
    const names = shown.map((m) => text(m));
    const side = mover === 'w' ? 'White' : 'Black';
    return {
      family: 'chess',
      seed,
      key: `chess:${variant}:${[...pieces].sort().join('')}`,
      label: variant === 'not-mate' ? 'Which move is not checkmate?' : `Mate in one for ${side}`,
      question: variant === 'not-mate'
        ? `${side} to move. Two of these moves are checkmate. Which one is NOT checkmate?`
        : `${side} to move. Find checkmate in one move.`,
      options: names,
      answerIndex,
      answer: names[answerIndex],
      thinkSeconds: 10,
      stepCount: 3,
      params: { variant, mover, pieces, moves: shown, answerMove, reply, kingSq, checkers, reason, fact },
    };
  }
  throw new Error(`chess: no puzzle for seed ${seed}`);
}

function narrate(p: Puzzle<ChessParams>): Line[] {
  const { variant, mover, reason } = p.params;
  const side = mover === 'w' ? 'White' : 'Black';
  const o = p.options!;
  const list = `${o[0]}, ${o[1]}, or ${o[2]}`;
  return [
    { id: 'h1', kind: 'hook', text: variant === 'not-mate' ? `${side} to move, and two of these moves are checkmate.` : `${side} to move. Can you find checkmate in one move?` },
    { id: 'h2', kind: 'hook', text: variant === 'not-mate' ? `Which one is not checkmate? ${list}?` : `Which move mates? ${list}?` },
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch the board.' },
    { id: 's1', kind: 'step', step: 1, text: variant === 'not-mate' ? `The odd one out is ${p.answer}.` : `The answer is ${p.answer}.` },
    { id: 's2', kind: 'step', step: 2, text: reason },
    { id: 'f1', kind: 'final', text: 'Always check every move that gives check. Follow for a new puzzle every day.' },
  ];
}

export const chess: Family<ChessParams> = { id: 'chess', generate: build, narrate };
