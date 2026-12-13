import { test } from 'node:test';
import assert from 'node:assert/strict';
import { illusion } from './index';

/** Independent check: re-measure the drawn geometry and compare, never reading the generator's own sizes. */
function expected(p: ReturnType<typeof illusion.generate>): { winner: string; ratio: number } {
  const q = p.params;
  let a: number, b: number, smallerWins = false;
  if (q.segs) {
    [a, b] = q.segs.map((s) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1));
  } else if (q.circles) {
    [a, b] = q.circles.map((c) => c.r);
  } else {
    [a, b] = q.grays!.map((h) => {
      assert.match(h, /^#([0-9a-f]{2})\1\1$/);
      return parseInt(h.slice(1, 3), 16);
    });
    smallerWins = true;
  }
  const sides = q.segs ? ['Top', 'Bottom'] : ['Left', 'Right'];
  const noun = { 'muller-lyer': 'line', ponzo: 'bar', ebbinghaus: 'circle', contrast: 'square' }[q.variant];
  const ratio = Math.max(a, b) / Math.min(a, b);
  if (Math.abs(a - b) < 1e-9) return { winner: q.variant === 'ebbinghaus' ? 'Same size' : q.variant === 'contrast' ? 'Same shade' : 'Equal', ratio: 1 };
  const first = smallerWins ? a < b : a > b;
  return { winner: `${first ? sides[0] : sides[1]} ${noun}`, ratio };
}

test('300 seeds: answer agrees with re-measured geometry, unique, deterministic, varied', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  let equalCount = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const p = illusion.generate(seed);
    const e = expected(p);
    const right = p.options![p.answerIndex!];
    assert.equal(right, e.winner, `seed ${seed}`);
    assert.equal(p.answer, right);
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.options!.filter((o) => o === right).length, 1);
    if (e.winner.match(/Equal|Same/)) equalCount++;
    else assert.ok(e.ratio >= 1.12, `difference too small for seed ${seed}: ${e.ratio}`);
    assert.equal(p.params.equal, e.ratio === 1);
    const lines = illusion.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN|%|#/.test(l.text)));
    assert.deepEqual(illusion.generate(seed), p);
    variants.add(p.params.variant);
    keys.add(p.key);
  }
  assert.equal(variants.size, 4);
  assert.ok(equalCount > 60 && equalCount < 180, `equal answers: ${equalCount}`);
  assert.ok(keys.size > 100, `only ${keys.size} distinct puzzles`);
});
