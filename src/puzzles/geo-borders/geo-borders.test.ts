import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geoBorders } from './index';
import { all, checkNumbers, find, minGap, textsOf } from '../geo-data/indep';

const IDS = ['h1', 'h2', 's0', 's1', 's2', 'f1'];
const cache = new Map<string, Set<string>>();
/** Neighbours recomputed from the outlines alone: outlines that touch (point-to-segment distance under 0.01 degrees). */
const touching = (id: string) => {
  if (!cache.has(id)) cache.set(id, new Set(all.filter((m) => m.id !== id && minGap(find(id), m) < 0.01).map((m) => m.id)));
  return cache.get(id)!;
};

test('geo-borders, 300 seeds: neighbour counts recomputed from geometry, unique answer, deterministic, varied', () => {
  const variants = new Set<string>(), keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = geoBorders.generate(seed);
    const { variant, ids } = p.params;
    const n = (id: string) => touching(id).size;
    ids.forEach((id) => { assert.ok(find(id).borders, `${id} must be border-safe`); assert.deepEqual([...touching(id)].sort(), find(id).borders); });
    const lines = geoBorders.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), IDS);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.equal(new Set(p.options).size, p.options!.length);
    assert.equal(p.options![p.answerIndex!], p.answer);
    const count = (m: RegExpMatchArray) => ids.some((id) => n(id) === Number(m[1]));
    const validators = [
      { re: /(\d+) (?:neighbours|countries|country|land neighbours)/, ok: count, what: 'count' },
      { re: /against (\d+) neighbours/, ok: count, what: 'count' },
    ];
    let texts = textsOf(p, lines);
    if (variant === 'more') {
      const [a, b] = ids;
      assert.ok(n(a) !== n(b) && Math.abs(n(a) - n(b)) >= 2);
      assert.equal(p.answer, find(n(a) > n(b) ? a : b).name);
    } else if (variant === 'count') {
      const c = n(ids[0]);
      assert.equal(p.answer, String(c));
      const wrongs = p.options!.filter((o) => o !== p.answer).map(Number);
      assert.ok(wrongs.every((w) => w >= 1 && w !== c));
      texts = texts.filter((t) => !p.options!.includes(t) || t === p.answer);
      validators.push({ re: /^\d+$/, ok: (m) => Number(m[0]) === c, what: 'answer' });
    } else if (variant === 'most-of-three') {
      const ns = ids.map(n).sort((x, y) => y - x);
      assert.ok(ns[0] - ns[1] >= 2 && ns[1] > ns[2]);
      assert.equal(p.answer, find(ids[ids.map(n).indexOf(ns[0])]).name);
    } else {
      const [a, b] = ids;
      const both = [...touching(a)].filter((x) => touching(b).has(x));
      assert.equal(both.length, 1, 'exactly one shared neighbour');
      assert.equal(p.answer, find(both[0]).name);
      assert.equal(p.params.answerId, both[0]);
      // distractors must each miss at least one of the two
      for (const o of p.options!) if (o !== p.answer) { const id = all.find((c) => c.name === o)!.id; assert.ok(!(touching(a).has(id) && touching(b).has(id))); }
    }
    checkNumbers(texts, validators);
    // names spoken in lists are exactly the independent neighbour sets
    if (variant !== 'shared') for (const id of ids) {
      const listed = lines.map((l) => l.text).join(' ');
      const subject = find(id).name;
      if (variant === 'more' || variant === 'count' || variant === 'most-of-three') {
        const m = listed.match(new RegExp(`${subject.replace(/[.*+?^${'$'}{}()|[\\]\\\\]/g, '\\\\$&')} borders ([^.]+)\\.`));
        if (m) assert.deepEqual(m[1].split(/, | and /).sort(), [...touching(id)].map((x) => find(x).name).sort());
      }
    }
    assert.deepEqual(geoBorders.generate(seed), p);
    variants.add(variant);
    keys.add(p.key);
  }
  assert.equal(variants.size, 4);
  assert.ok(keys.size > 100, `only ${keys.size} distinct keys`);
});
