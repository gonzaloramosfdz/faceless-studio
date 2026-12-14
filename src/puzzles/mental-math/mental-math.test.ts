import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mentalMath } from './index';

const fmtCents = (c: bigint) => `$${c / 100n}.${String(c % 100n).padStart(2, '0')}`;

test('300 seeds: answers and every trick step agree with direct arithmetic', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = mentalMath.generate(seed);
    const { variant, n1, n2, steps } = p.params;
    const A = BigInt(n1), B = BigInt(n2);
    let expected: string;
    if (variant === 'tip-15') {
      // bill in dollars * 15 percent, in cents, using exact integer arithmetic
      const cents = A * 100n * 15n / 100n;
      assert.equal(A * 100n * 15n % 100n, 0n);
      expected = fmtCents(cents);
      assert.equal(steps[0].value, fmtCents(A * 100n / 10n));
      assert.equal(steps[1].value, fmtCents(A * 100n / 20n));
    } else {
      expected = String(A * B);
    }
    assert.equal(p.answer, expected, `answer wrong for ${p.key}`);
    assert.equal(steps[steps.length - 1].value, expected, `last step is not the answer for ${p.key}`);
    if (variant === 'times-11') {
      const [a, b] = String(n1).split('').map(Number);
      assert.equal(steps[0].value, `${a} | ${b}`);
      assert.equal(steps[1].value, `${a} + ${b} = ${a + b}`);
      assert.equal(n2, 11);
    }
    if (variant === 'square-5') {
      const a = Math.floor(n1 / 10);
      assert.equal(n1 % 10, 5);
      assert.equal(steps[1].value, `${a} × ${a + 1} = ${a * (a + 1)}`);
      assert.equal(steps[2].value, `${a * (a + 1)}25`, 'trick glue');
    }
    if (variant === 'near-100') {
      const dx = 100 - n1, dy = 100 - n2;
      assert.equal(steps[0].value, `${dx} and ${dy}`);
      assert.equal(n1 - dy, n2 - dx, 'crosswise subtraction is symmetric');
      assert.equal(steps[1].value, `${n1} − ${dy} = ${n1 - dy}`);
      assert.equal(steps[2].value, `${dx} × ${dy} = ${String(dx * dy).padStart(2, '0')}`);
      assert.equal(`${n1 - dy}${String(dx * dy).padStart(2, '0')}`, String(n1 * n2), 'joined string equals the product');
    }
    // options
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.options![p.answerIndex!], expected);
    assert.equal(p.options!.filter((o) => o === expected).length, 1);
    assert.equal(p.stepCount, 3);
    const lines = mentalMath.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(!lines.some((l) => /undefined|NaN|\{|[×−$%=+]/.test(l.text)), 'narration must be speakable');
    assert.deepEqual(mentalMath.generate(seed), p);
    variants.add(variant);
    keys.add(p.key);
  }
  assert.equal(variants.size, 4);
  assert.ok(keys.size > 100, `only ${keys.size} distinct puzzles in 300 seeds`);
});
