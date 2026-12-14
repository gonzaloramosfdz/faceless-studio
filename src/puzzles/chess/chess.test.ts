import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chess } from './index';

/** Independent engine: pieces are objects in a list, attacks come from per-piece target lists, no shared code. */
interface Pc { c: 'w' | 'b'; k: string; f: number; r: number }
const parsePieces = (list: string[]): Pc[] => list.map((s) => ({ c: s[0] as 'w' | 'b', k: s[1], f: 'abcdefgh'.indexOf(s[2]), r: Number(s[3]) - 1 }));
const occ = (ps: Pc[], f: number, r: number) => ps.find((p) => p.f === f && p.r === r);
const inside = (f: number, r: number) => f >= 0 && f < 8 && r >= 0 && r < 8;

/** Squares a piece attacks (control), regardless of what stands there. */
function controls(ps: Pc[], p: Pc): [number, number][] {
  const out: [number, number][] = [];
  const jump = (d: number[][]) => d.forEach(([a, b]) => inside(p.f + a, p.r + b) && out.push([p.f + a, p.r + b]));
  const slide = (d: number[][]) => d.forEach(([a, b]) => {
    for (let n = 1; ; n++) {
      const f = p.f + a * n, r = p.r + b * n;
      if (!inside(f, r)) break;
      out.push([f, r]);
      if (occ(ps, f, r)) break;
    }
  });
  const rook = [[1, 0], [-1, 0], [0, 1], [0, -1]], bis = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  if (p.k === 'N') jump([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]);
  if (p.k === 'K') jump([...rook, ...bis]);
  if (p.k === 'P') jump([[-1, p.c === 'w' ? 1 : -1], [1, p.c === 'w' ? 1 : -1]]);
  if (p.k === 'R' || p.k === 'Q') slide(rook);
  if (p.k === 'B' || p.k === 'Q') slide(bis);
  return out;
}
const kingInCheck = (ps: Pc[], c: 'w' | 'b') => {
  const k = ps.find((p) => p.c === c && p.k === 'K')!;
  return ps.some((p) => p.c !== c && controls(ps, p).some(([f, r]) => f === k.f && r === k.r));
};
type M = { p: Pc; f: number; r: number };
function legal(ps: Pc[], c: 'w' | 'b'): M[] {
  const cand: M[] = [];
  for (const p of ps.filter((x) => x.c === c)) {
    if (p.k !== 'P') {
      for (const [f, r] of controls(ps, p)) { const t = occ(ps, f, r); if (!t || t.c !== c) cand.push({ p, f, r }); }
    } else {
      const d = c === 'w' ? 1 : -1;
      if (!occ(ps, p.f, p.r + d)) {
        cand.push({ p, f: p.f, r: p.r + d });
        if (p.r === (c === 'w' ? 1 : 6) && !occ(ps, p.f, p.r + 2 * d)) cand.push({ p, f: p.f, r: p.r + 2 * d });
      }
      for (const df of [-1, 1]) { const t = occ(ps, p.f + df, p.r + d); if (t && t.c !== c) cand.push({ p, f: p.f + df, r: p.r + d }); }
    }
  }
  return cand.filter((m) => !kingInCheck(after(ps, m), c));
}
function after(ps: Pc[], m: M): Pc[] {
  return ps.filter((x) => !(x.f === m.f && x.r === m.r) && x !== m.p).concat([{ ...m.p, f: m.f, r: m.r }]);
}
const mates = (ps: Pc[], c: 'w' | 'b') => legal(ps, c).filter((m) => {
  const n = after(ps, m), foe = c === 'w' ? 'b' : 'w';
  return kingInCheck(n, foe) && legal(n, foe).length === 0;
});
const sq = (s: number) => 'abcdefgh'[s % 8] + (Math.floor(s / 8) + 1);
const KIND: Record<string, string> = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn' };
const name = (m: M) => `${m.f},${m.r}`;

test('300 seeds: mating moves enumerated independently, answers unique, deterministic, varied', () => {
  const keys = new Set<string>(), variants = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = chess.generate(seed);
    const q = p.params;
    const ps = parsePieces(q.pieces);
    const foe = q.mover === 'w' ? 'b' : 'w';
    assert.equal(ps.filter((x) => x.k === 'K').length, 2);
    assert.ok(!kingInCheck(ps, foe) && !kingInCheck(ps, q.mover), 'legal start position');
    assert.ok(ps.every((x) => x.k !== 'P' || (x.r >= 2 && x.r <= 5)), 'no promotions possible');
    const mm = mates(ps, q.mover);
    const shown = q.moves.map((m) => legal(ps, q.mover).find((x) => x.p.f === m.from % 8 && x.p.r === Math.floor(m.from / 8) && x.f === m.to % 8 && x.r === Math.floor(m.to / 8)));
    assert.ok(shown.every(Boolean), `seed ${seed}: shown moves are legal`);
    const shownMates = shown.filter((m) => mm.some((x) => x.p === m!.p && x.f === m!.f && x.r === m!.r));
    if (q.variant === 'not-mate') {
      assert.ok(mm.length >= 2);
      assert.equal(shownMates.length, 2, 'two shown moves mate');
      assert.equal(shown.length - shownMates.length, 1);
      assert.ok(!shownMates.includes(shown[p.answerIndex!]), 'answer is the non-mate');
    } else {
      assert.equal(mm.length, 1, `seed ${seed}: exactly one mate in the position`);
      assert.equal(shownMates.length, 1);
      assert.equal(shownMates[0], shown[p.answerIndex!]);
      assert.equal(q.mover, q.variant === 'mate-white' ? 'w' : 'b');
    }
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    // Option wording matches the independent move list.
    shown.forEach((m, i) => assert.ok(p.options![i].startsWith(KIND[m!.p.k]) && p.options![i].endsWith(`to ${sq(m!.r * 8 + m!.f)}`), p.options![i]));
    if (q.reply) assert.ok(legal(after(ps, shown[p.answerIndex!]!), foe).length > 0);
    const lines = chess.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    assert.deepEqual(chess.generate(seed), p);
    assert.ok(p.key.startsWith(`chess:${q.variant}:`));
    keys.add(p.key);
    variants.add(q.variant);
    void name;
  }
  assert.equal(variants.size, 3);
  assert.equal(keys.size, 300);
});
