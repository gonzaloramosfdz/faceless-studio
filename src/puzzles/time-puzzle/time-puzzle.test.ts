import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timePuzzle, WEEKDAYS, MONTHS } from './index';

/** Independent: JS Date in UTC. */
const jsDay = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

test('300 seeds: weekdays, clock angles and Friday the 13th agree with independent computation', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = timePuzzle.generate(seed);
    const q = p.params;
    if (q.variant === 'weekday') {
      assert.ok(q.y >= 1900 && q.y <= 2099);
      assert.equal(WEEKDAYS[jsDay(q.y, q.m, q.d)], p.answer, `weekday wrong for ${p.key}`);
      assert.equal(p.options![p.answerIndex!], p.answer);
      const total = Number(q.steps[3].value.split(' ')[0]);
      assert.equal(total % 7, Number(q.steps[3].value.split(' ')[2]));
      assert.equal((total % 7 + 6) % 7, jsDay(q.y, q.m, q.d));
    } else if (q.variant === 'clock-angle') {
      // positions in half degrees: minute hand 12 per minute, hour hand 60 per hour plus 1 per minute
      const hp = (q.hour % 12) * 60 + q.minute, mp = 12 * q.minute;
      const diff = Math.abs(hp - mp);
      const small = Math.min(diff, 720 - diff);
      assert.equal(p.answer, `${small / 2}°`);
      assert.equal(q.angle * 2, small);
      assert.equal(p.options![p.answerIndex!], p.answer);
      assert.ok(!(q.angle === 0 || q.angle === 180));
    } else {
      let n = 0;
      for (let mth = 1; mth <= 12; mth++) {
        const day = jsDay(q.y, mth, 13);
        assert.equal(q.thirteenths[mth - 1], day);
        if (day === 5) n++;
      }
      assert.ok(n >= 1 && n <= 3);
      assert.equal(String(n), p.answer);
      assert.equal(p.options![p.answerIndex!], String(n));
      assert.ok(MONTHS.length === 12);
    }
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.options!.filter((o) => o === p.answer).length, 1);
    const lines = timePuzzle.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(!lines.some((l) => /undefined|NaN|\{|[×−$%=+°]/.test(l.text)), 'narration must be speakable');
    assert.deepEqual(timePuzzle.generate(seed), p);
    variants.add(q.variant);
    keys.add(p.key);
  }
  assert.equal(variants.size, 3);
  assert.ok(keys.size > 150, `only ${keys.size} distinct puzzles in 300 seeds`);
});

test('Zeller sanity: known dates', () => {
  assert.equal(jsDay(2000, 1, 1), 6);
  assert.equal(jsDay(1999, 12, 31), 5);
});
