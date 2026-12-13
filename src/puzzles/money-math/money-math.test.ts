import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyMath } from './index';

const grp = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** Year-by-year multiplication, independent of Math.pow. */
function balance(p: number, ratePct: number, years: number) {
  let b = p;
  for (let y = 0; y < years; y++) b += (b * ratePct) / 100;
  return b;
}
/** Years until the balance first reaches 2x, found by counting in tiny steps with continuous compounding of the same annual factor. */
function doublingTime(ratePct: number) {
  const f = 1 + ratePct / 100;
  let t = 0, v = 1;
  const dt = 1e-4, step = Math.pow(f, dt);
  while (v < 2) { v *= step; t += dt; }
  return t;
}

test('300 seeds: money math recomputed independently', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = moneyMath.generate(seed);
    const q = p.params;
    variants.add(q.variant);
    keys.add(p.key);
    assert.ok(p.key.startsWith(`money-math:${q.variant}:`));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    const lines = moneyMath.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => !/undefined|NaN/.test(l.text)));
    assert.ok(!lines.some((l) => /[$%×]/.test(l.text)), 'narration spells out units');
    assert.match(lines[5].text, /math, not financial advice/);
    assert.match(q.source, /not financial advice/i);
    const text = lines.map((l) => l.text).join(' ');
    assert.deepEqual(moneyMath.generate(seed), p);

    if (q.variant === 'invest') {
      const finals = q.plans!.map((pl) => balance(pl.principal, pl.rate, q.years!));
      q.plans!.forEach((pl, i) => assert.ok(Math.abs(pl.final - finals[i]) < 1e-6 * finals[i]));
      const best = Math.max(...finals);
      assert.equal(finals[p.answerIndex!], best);
      finals.forEach((f, i) => i !== p.answerIndex && assert.ok((best - f) / best >= 0.1, 'margin'));
      assert.ok(q.plans![p.answerIndex!].principal < Math.max(...q.plans!.map((x) => x.principal)));
      p.options!.forEach((o, i) => assert.equal(o, `$${grp(q.plans![i].principal)} at ${q.plans![i].rate}%`));
      assert.ok(text.includes(grp(best)) && q.fact.includes(`$${grp(best)}`));
    } else if (q.variant === 'lossgain') {
      const s = q.start!, pc = q.pct!;
      const f1 = q.order === 'loss-first' ? 1 - pc / 100 : 1 + pc / 100;
      const f2 = q.order === 'loss-first' ? 1 + pc / 100 : 1 - pc / 100;
      const end = s * f1 * f2;
      assert.ok(Math.abs(end - s * (1 - (pc / 100) ** 2)) < 1e-9);
      assert.equal(p.answer, `$${grp(end)}`);
      assert.ok(end < s);
      const vals = p.options!.map((o) => Number(o.replace(/[$,]/g, '')));
      const sorted = [...vals].sort((a, b) => a - b);
      assert.ok(sorted[1] / sorted[0] >= 1.1 && sorted[2] / sorted[1] >= 1.1, 'options spread');
      assert.ok(text.includes(grp(end)) && text.includes(grp(s - end)) && text.includes(grp(s * f1)));
      [s, s * f1, end].forEach((v, i) => assert.ok(Math.abs(q.steps![i].value - v) < 1e-9));
    } else {
      const r = q.rate!;
      const exact = doublingTime(r);
      assert.ok(Math.abs(exact - q.exact!) < 2e-3, `exact ${exact} vs ${q.exact}`);
      assert.equal(p.answer, `${q.exact!.toFixed(1)} years`);
      assert.equal(p.answer, `${exact.toFixed(1)} years`);
      const vs = p.options!.map((o) => parseFloat(o));
      const sorted = [...vs].sort((a, b) => a - b);
      assert.ok(sorted[1] / sorted[0] >= 1.1 && sorted[2] / sorted[1] >= 1.1, 'unique with margin');
      assert.ok(vs.some((v) => Math.abs(v - 100 / r) < 0.05));
      assert.ok(Math.abs(q.rule72! - 72 / r) < 1e-12);
      assert.ok(Math.abs(q.rule72! - exact) / exact < 0.05, 'rule of 72 is close');
      assert.ok(text.includes(q.exact!.toFixed(2)) && text.includes((72 / r).toFixed(1)));
      assert.ok(q.fact.includes((72 / r).toFixed(1)) && q.fact.includes(exact.toFixed(2)));
    }
  }
  assert.equal(variants.size, 3);
  assert.ok(keys.size >= 120, `only ${keys.size} distinct keys`);
});
