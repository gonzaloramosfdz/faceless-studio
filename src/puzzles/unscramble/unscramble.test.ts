import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unscramble } from './index';

// Independent: load the vendored list straight from disk and use its own letter-count logic.
const list: string[] = JSON.parse(readFileSync(new URL('./words.json', import.meta.url), 'utf8'));
const BLOCK = ['kill', 'blood', 'death', 'dead', 'gun', 'hate', 'drunk', 'devil', 'damn', 'hell', 'crap', 'nazi', 'sex', 'butt', 'poop', 'fart', 'idiot', 'stupid', 'dumb'];
const sorted = (w: string) => [...w].sort().join('');
const canMake = (tiles: string, w: string) => {
  const pool = [...tiles];
  for (const c of w) { const i = pool.indexOf(c); if (i < 0) return false; pool.splice(i, 1); }
  return true;
};

test('vendored list: lowercase, 5-7 letters, no duplicates, no anagram pairs, clean', () => {
  assert.ok(list.length >= 400);
  assert.equal(new Set(list).size, list.length);
  assert.ok(list.every((w) => /^[a-z]{5,7}$/.test(w)));
  assert.equal(new Set(list.map(sorted)).size, list.length, 'no two words are anagrams');
  assert.ok(list.every((w) => !BLOCK.includes(w)));
});

test('300 seeds: exactly one right option, unique anagram, deterministic, varied', () => {
  const keys = new Set<string>(), variants = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = unscramble.generate(seed);
    const q = p.params;
    assert.ok(list.includes(q.word));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.ok(p.options!.every((o) => list.includes(o)));
    assert.equal(p.options![p.answerIndex!], q.word);
    assert.equal(p.answer, q.word);
    const good = p.options!.filter((o) => (q.variant === 'scramble' ? sorted(o) === sorted(q.tiles) : canMake(q.tiles, o)));
    assert.deepEqual(good, [q.word], `seed ${seed}`);
    if (q.variant === 'scramble') {
      assert.deepEqual(list.filter((w) => sorted(w) === sorted(q.tiles)), [q.word], 'unique anagram in list');
      assert.notEqual(q.tiles, q.word);
      assert.equal(q.tiles.length, q.word.length);
    } else {
      assert.ok(q.tiles.length > q.word.length && q.word.length <= 6);
    }
    // order maps slots to tiles
    assert.equal(q.order.map((i) => q.tiles[i]).join(''), q.word);
    assert.equal(new Set(q.order).size, q.word.length);
    const lines = unscramble.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    assert.deepEqual(unscramble.generate(seed), p);
    keys.add(p.key);
    variants.add(q.variant);
  }
  assert.equal(variants.size, 2);
  assert.equal(keys.size, 300);
});
