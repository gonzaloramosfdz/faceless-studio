import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataCross } from './index';
import { assertNumbers, commonChecks, last, say, tokensOf, val } from '../data-set/testkit';

test('data-cross, 300 seeds: the climber is lowest at the start and highest at the end, both by 10%', () => {
  const { variants, out } = commonChecks(dataCross);
  assert.equal(variants.size, 6);
  for (const p of out) {
    const q = p.params;
    const ind = q.indicator;
    assert.equal(q.year1, last(ind));
    const first = q.entries.map((e: any) => val(ind, e.iso, q.year0)!);
    const end = q.entries.map((e: any) => val(ind, e.iso, q.year1)!);
    assert.ok([...first, ...end].every((v) => v !== null && v > 0), 'missing value used');
    q.entries.forEach((e: any) => {
      assert.equal(e.values.length, q.year1 - q.year0 + 1);
      e.values.forEach((v: number, i: number) => assert.equal(v, val(ind, e.iso, q.year0 + i)));
    });
    const a = p.answerIndex!;
    const others = [0, 1, 2].filter((i) => i !== a);
    for (const o of others) {
      assert.ok(first[a] * 1.1 <= first[o], 'not lowest by 10% at start');
      assert.ok(end[a] >= end[o] * 1.1, 'not highest by 10% at end');
    }
    assert.equal(q.climber, q.entries[a].iso);
    const sa = say(ind, first[a]), sb = say(ind, end[a]);
    const allowed = tokensOf(String(q.year0), String(q.year1), ...end.map((v: number) => say(ind, v).spoken), sa.spoken);
    const lines = dataCross.narrate(p);
    assertNumbers(lines.map((l) => l.text), allowed, 'narration');
    const s2 = lines.find((l) => l.id === 's2')!.text;
    assert.ok(s2.includes(sa.spoken) && s2.includes(sb.spoken));
    assertNumbers([q.fact, p.question, ...q.entries.map((e: any) => e.label)], tokensOf(String(q.year0), String(q.year1), ...end.map((v: number) => say(ind, v).screen), sa.screen), 'screen');
    assert.equal(q.fact, `${q.entries[a].name}: from ${sa.screen} to ${sb.screen}`);
  }
});
