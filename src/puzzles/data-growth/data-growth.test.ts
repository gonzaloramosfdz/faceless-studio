import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataGrowth } from './index';
import { assertNumbers, commonChecks, last, round, tokensOf, val } from '../data-set/testkit';

const REL = new Set(['pop', 'gdp', 'co2']);
test('data-growth, 300 seeds: changes recomputed from the data, unique winner with a 10% margin', () => {
  const { variants, out } = commonChecks(dataGrowth);
  assert.equal(variants.size, 6);
  for (const p of out) {
    const q = p.params;
    const ind = q.indicator;
    assert.equal(q.year1, last(ind));
    assert.ok([2000, 2005, 2010].includes(q.year0));
    const change: number[] = [];
    const texts: string[] = [];
    q.entries.forEach((e: any) => {
      const s: number[] = [];
      for (let y = q.year0; y <= q.year1; y++) {
        const v = val(ind, e.iso, y);
        assert.ok(v !== null && v > 0, 'missing value used');
        s.push(v!);
      }
      const c = REL.has(ind) ? (s[s.length - 1] / s[0] - 1) * 100 : Math.round(s[s.length - 1] * 100 - s[0] * 100) / 100;
      change.push(c);
      const plotted = REL.has(ind) ? s.map((v) => (v / s[0]) * 100) : s;
      assert.equal(e.values.length, s.length);
      e.values.forEach((v: number, i: number) => assert.ok(Math.abs(v - plotted[i]) < 1e-9));
      const mag = Math.abs(c);
      const txt = REL.has(ind) ? `${mag >= 10 ? String(Math.round(mag)) : round(mag, 1)}` : round(mag, 1);
      texts.push(txt);
      assert.ok(e.label.includes(txt), `label ${e.label} vs ${txt}`);
    });
    const sorted = [...change].sort((a, b) => b - a);
    assert.equal(p.answerIndex, change.indexOf(sorted[0]));
    assert.ok(sorted[0] > 0 && sorted[1] > 0 && sorted[0] - sorted[1] >= 0.1 * sorted[0] - 1e-9, 'margin');
    assert.notEqual(texts[change.indexOf(sorted[0])], texts[change.indexOf(sorted[1])]);
    const allowed = tokensOf(String(q.year0), String(q.year1), ...texts);
    const lines = dataGrowth.narrate(p);
    assertNumbers(lines.map((l) => l.text), allowed, 'narration');
    assertNumbers([q.fact, p.question, ...q.entries.map((e: any) => e.label)], allowed, 'screen');
    const s2 = lines.find((l) => l.id === 's2')!.text;
    texts.forEach((t) => assert.ok(s2.includes(t)));
    assert.ok(s2.includes(String(q.year0)));
  }
});
