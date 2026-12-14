import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sequence, fitAll, type SeqRule } from './index';

/** Independent evaluation: build the sequence by repeated stepping instead of the closed forms used by the generator. */
function stepwise(rule: SeqRule, count: number): number[] {
  const t: number[] = [];
  switch (rule.kind) {
    case 'arith': for (let i = 0, v = rule.a; i < count; i++, v += rule.d) t.push(v); break;
    case 'geom': for (let i = 0, v = rule.a; i < count; i++, v *= rule.r) t.push(v); break;
    case 'alt': for (let i = 0, v = rule.a; i < count; i++, v += i % 2 === 1 ? rule.d1 : rule.d2) t.push(v); break;
    case 'altmul': for (let i = 0, v = rule.a; i < count; i++) { t.push(v); v = (i % 2 === 0) === rule.mulFirst ? v * rule.m : v + rule.d; } break;
    case 'square': for (let i = 0; i < count; i++) t.push((rule.k + i) * (rule.k + i)); break;
    case 'cube': for (let i = 0; i < count; i++) t.push((rule.k + i) * (rule.k + i) * (rule.k + i)); break;
    case 'tri': for (let i = 0, v = 0; i < count; i++) { v = 0; for (let j = 1; j <= rule.k + i; j++) v += j; t.push(v); } break;
    case 'fib': { t.push(rule.a, rule.b); while (t.length < count) t.push(t[t.length - 1] + t[t.length - 2]); t.length = count; break; }
    case 'grow': for (let i = 0, v = rule.a, g = rule.d; i < count; i++, v += g, g += rule.e) t.push(v); break;
  }
  return t;
}

test('300 seeds: answer matches an independent evaluation and no other fitted rule disagrees', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = sequence.generate(seed);
    const { rule, shown, next, ops, variant } = p.params;
    const ref = stepwise(rule, shown.length + 1);
    assert.deepEqual(ref.slice(0, shown.length), shown, `shown terms off for seed ${seed}`);
    assert.equal(ref[shown.length], next);
    assert.deepEqual([...new Set(fitAll(shown))], [next], `ambiguous rule for seed ${seed}: ${shown}`);
    assert.equal(ops.length, shown.length);
    // options: three distinct, none predicted by any fitted rule except the answer
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.options![p.answerIndex!], String(next));
    assert.equal(p.answer, String(next));
    assert.equal(p.options!.filter((o) => fitAll(shown).includes(Number(o))).length, 1);
    assert.equal(p.options!.filter((o) => Number(o) === ref[shown.length]).length, 1);
    const lines = sequence.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(!lines.some((l) => /undefined|NaN|\{|×|−/.test(l.text)), 'narration must be filled and speakable');
    assert.deepEqual(sequence.generate(seed), p);
    variants.add(variant);
    keys.add(p.key);
  }
  assert.ok(variants.size >= 3);
  assert.ok(keys.size > 150, `only ${keys.size} distinct puzzles in 300 seeds`);
});

test('fitAll sees through ambiguous sequences', () => {
  assert.deepEqual([...new Set(fitAll([2, 4, 6, 8, 10]))], [12]);
  assert.deepEqual([...new Set(fitAll([1, 2, 4, 8, 16]))], [32]);
});
