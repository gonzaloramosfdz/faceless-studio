import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../core/rng';
import { galton } from './index';

/** Independent re-simulation: ball by ball, tracking position on the peg board as a column index. */
function resim(simSeed: number, rows: number, balls: number, pRight: number, bumper: { row: number; col: number; dir: number } | null) {
  const r = rng(simSeed);
  const bins = new Array(rows + 1).fill(0);
  for (let b = 0; b < balls; b++) {
    let col = 0;
    for (let row = 0; row < rows; row++) {
      const u = r.next();
      let right = u < pRight;
      if (bumper && row === bumper.row && col === bumper.col) right = bumper.dir === 1;
      if (right) col += 1;
    }
    bins[col] += 1;
  }
  return bins;
}

test('300 seeds: bins re-simulated, unique answer, deterministic, varied', () => {
  const keys = new Set<string>();
  const variants = new Set<string>();
  const winners = new Set<number>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = galton.generate(seed);
    const q = p.params;
    assert.deepEqual(galton.generate(seed), p, 'deterministic');
    const bins = resim(q.simSeed, q.rows, q.balls, q.pRight, q.bumper);
    assert.deepEqual(bins, q.bins, `seed ${seed}`);
    assert.equal(bins.reduce((a, b) => a + b, 0), q.balls);
    assert.equal(q.paths.length, q.balls);
    // each stored path lands in the bin it is counted in, and honours the bumper
    const again = new Array(q.rows + 1).fill(0);
    for (const path of q.paths) {
      assert.equal(path.length, q.rows);
      let col = 0;
      path.forEach((d, row) => {
        if (q.bumper && q.bumper.row === row && q.bumper.col === col) assert.equal(d, q.bumper.dir);
        col += d;
      });
      again[col]++;
    }
    assert.deepEqual(again, bins);
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    if (q.variant === 'middle') {
      const m = Math.floor((q.rows + 1) / 2);
      const total = bins[m - 1] + bins[m] + bins[m + 1];
      assert.equal(p.answer, String(total));
    } else {
      const sorted = [...bins].sort((a, b) => b - a);
      assert.ok(sorted[0] - sorted[1] >= 2, 'clear winner');
      assert.equal(p.answer, `Bin ${bins.indexOf(sorted[0]) + 1}`);
      winners.add(bins.indexOf(sorted[0]) - Math.floor(q.rows / 2));
    }
    if (q.variant === 'tilt') assert.notEqual(q.pRight, 0.5);
    if (q.variant === 'bumper') assert.ok(q.bumper);
    const lines = galton.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    keys.add(p.key);
    variants.add(q.variant);
  }
  assert.equal(variants.size, 4);
  assert.ok(winners.size >= 4, `winner offsets ${[...winners]}`);
  assert.ok(keys.size >= 290, `only ${keys.size} distinct puzzles`);
});
