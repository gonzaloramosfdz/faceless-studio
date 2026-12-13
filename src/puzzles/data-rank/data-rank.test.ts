import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataRank } from './index';
import { assertNumbers, commonChecks, last, ratioText, say, tokensOf, val, UN_COUNT } from '../data-set/testkit';

test('data set holds exactly the 193 UN member states', () => assert.equal(UN_COUNT, 193));

test('data-rank, 300 seeds: every number recomputed from the data, unique winner with a 10% margin', () => {
  const { variants, out } = commonChecks(dataRank);
  assert.equal(variants.size, 7);
  for (const p of out) {
    const q = p.params;
    const ind = q.indicator;
    assert.ok([last(ind), last(ind) - 5, last(ind) - 10].includes(q.year1));
    const vals = q.entries.map((e: any) => val(ind, e.iso, q.year1));
    assert.ok(vals.every((v: number | null) => v !== null && v > 0), 'missing value used');
    q.entries.forEach((e: any, i: number) => assert.equal(e.values[0], vals[i]));
    const sorted = [...vals].sort((a, b) => (q.dir === 'hi' ? b - a : a - b));
    const winner = vals.indexOf(sorted[0]);
    assert.equal(p.answerIndex, winner);
    const ratio = q.dir === 'hi' ? sorted[0] / sorted[1] : sorted[1] / sorted[0];
    assert.ok(ratio >= 1.1, `margin ${ratio}`);
    // numbers on screen and in narration
    const vs = vals.map((v: number) => say(ind, v));
    const lines = dataRank.narrate(p);
    const allowed = tokensOf(String(q.year1), ...vs.map((s: any) => s.spoken), ratioText(ratio));
    assertNumbers(lines.map((l) => l.text), allowed, 'narration');
    assertNumbers([q.fact, p.question, ...q.entries.map((e: any) => e.label)], tokensOf(String(q.year1), ...vs.map((s: any) => s.screen)), 'screen');
    const s1 = lines.find((l) => l.id === 's1')!.text;
    assert.ok(s1.includes(vs[winner].spoken) && s1.includes(String(q.year1)));
    assert.ok(lines.find((l) => l.id === 's2')!.text.includes(ratioText(ratio)));
    q.entries.forEach((e: any, i: number) => assert.equal(e.label, vs[i].screen));
  }
});
