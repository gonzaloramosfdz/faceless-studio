import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchsticks } from './index';

/** Independent solver: sticks are named sets of "slot:segment" strings; every legal equation text is a candidate,
 *  and a candidate is reachable when the stick sets differ by exactly the right number of sticks. */
const SEG: Record<string, string> = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
function sticks(text: string): Set<string> {
  const [a, op, b, , c] = text.replace(/ /g, '');
  const out = new Set<string>();
  const put = (slot: number, segs: string) => [...segs].forEach((s) => out.add(`${slot}${s}`));
  put(0, SEG[a]);
  put(1, op === '+' ? 'hv' : 'h');
  put(2, SEG[b]);
  put(3, 'tb');
  put(4, SEG[c]);
  return out;
}
const norm = (t: string) => t.replace(/ /g, '');
const truth = (t: string) => {
  const m = /^(\d)([+-])(\d)=(\d)$/.exec(norm(t))!;
  return (m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3]) === +m[4];
};
const diff = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));
function reachable(start: string, cand: string, variant: string) {
  const s = sticks(start), c = sticks(cand);
  const removed = diff(s, c).length, added = diff(c, s).length;
  return variant === 'move' ? removed === 1 && added === 1 : variant === 'remove' ? removed === 1 && added === 0 : removed === 0 && added === 1;
}
const all: string[] = [];
for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) for (const o of ['+', '-']) all.push(`${a}${o}${b}=${c}`);

test('300 seeds: unique true-and-reachable answer, checked by brute force over all equations', () => {
  const keys = new Set<string>();
  const variants = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = matchsticks.generate(seed);
    const q = p.params;
    assert.equal(truth(q.startStr), false, `start must be wrong, seed ${seed}`);
    const solutions = all.filter((c) => truth(c) && reachable(q.startStr, c, q.variant));
    assert.deepEqual(solutions, [norm(q.targetStr)], `seed ${seed}: ${q.startStr}`);
    assert.equal(norm(p.options![p.answerIndex!]), solutions[0]);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    const good = p.options!.filter((o) => truth(o) && reachable(q.startStr, norm(o), q.variant));
    assert.equal(good.length, 1);
    for (const o of p.options!) assert.ok(/^\d [+-] \d = \d$/.test(o), 'every option is a legal equation');
    // The stored stick positions match the difference between start and target.
    const s = sticks(q.startStr), t = sticks(q.targetStr);
    assert.equal(q.from !== null, diff(s, t).length === 1);
    assert.equal(q.to !== null, diff(t, s).length === 1);
    const lines = matchsticks.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN|[+=]/.test(l.text)));
    assert.deepEqual(matchsticks.generate(seed), p);
    keys.add(p.key);
    variants.add(q.variant);
  }
  assert.equal(variants.size, 3);
  assert.ok(keys.size > 100, `only ${keys.size} distinct puzzles`);
});
