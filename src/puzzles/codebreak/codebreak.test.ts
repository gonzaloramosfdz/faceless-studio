import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codebreak } from './index';

/** Independent check: brute force every string over the alphabet (repeats allowed in the scan, then filtered),
 *  and count feedback with a multiset method different from the generator's. */
function score(secret: string, guess: string): [number, number] {
  const rest: Record<string, number> = {};
  let place = 0;
  for (let i = 0; i < guess.length; i++) {
    if (secret[i] === guess[i]) place++;
    else rest[secret[i]] = (rest[secret[i]] ?? 0) + 1;
  }
  let wrong = 0;
  for (let i = 0; i < guess.length; i++) if (secret[i] !== guess[i] && rest[guess[i]] > 0) { rest[guess[i]]--; wrong++; }
  return [place, wrong];
}
function everything(alphabet: string, length: number): string[] {
  let out = [''];
  for (let i = 0; i < length; i++) out = out.flatMap((s) => [...alphabet].map((ch) => s + ch));
  return out.filter((s) => new Set(s).size === length);
}
const cache = new Map<string, string[]>();
const space = (a: string, n: number) => cache.get(a + n) ?? (cache.set(a + n, everything(a, n)), cache.get(a + n)!);

test('300 seeds: exactly one code fits all clues (brute force), decoys fail, deterministic, varied', () => {
  const keys = new Set<string>(), variants = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = codebreak.generate(seed);
    const q = p.params;
    const fitsAll = (c: string) => q.clues.every((k) => { const [a, b] = score(c, k.guess); return a === k.place && b === k.wrong; });
    const sols = space(q.alphabet, q.length).filter(fitsAll);
    assert.deepEqual(sols, [q.code], `seed ${seed}`);
    assert.equal(p.answer, q.code);
    assert.equal(p.options![p.answerIndex!], q.code);
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.options!.filter(fitsAll).length, 1);
    for (const o of p.options!) assert.equal(o.length, q.length);
    assert.ok(q.clues.length >= 4 && q.clues.length <= 6, `${q.clues.length} clues`);
    assert.ok(q.clues.every((k) => k.guess.length === q.length && new Set(k.guess).size === q.length && k.guess !== q.code));
    const lines = codebreak.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    assert.match(lines[0].text + lines[1].text, new RegExp(`Clue ${q.clues.length}:`));
    assert.deepEqual(codebreak.generate(seed), p);
    keys.add(p.key);
    variants.add(q.variant);
  }
  assert.equal(variants.size, 3);
  assert.equal(keys.size, 300);
});
