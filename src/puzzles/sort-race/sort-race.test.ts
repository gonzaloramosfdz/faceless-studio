import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortRace, trace, NAME } from './index';
import type { SortAlgo } from './index';

/** Independent counters, written without any shared code: pure counting, no traces. */
function inversions(a: number[]) {
  let c = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) c++;
  return c;
}
function refBubble(input: number[]) {
  const a = [...input];
  let cost = 0, len = a.length;
  for (;;) {
    let any = false;
    for (let i = 0; i + 1 < len; i++) { cost++; if (a[i] > a[i + 1]) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; cost++; any = true; } }
    len--;
    if (!any || len < 2) break;
  }
  return cost;
}
function refInsertion(input: number[]) {
  // swaps = inversions; compares per bar = bars it passes + one more if a smaller bar stops it.
  let cost = inversions(input);
  for (let i = 1; i < input.length; i++) {
    const travel = input.slice(0, i).filter((v) => v > input[i]).length;
    cost += travel + (travel === i ? 0 : 1);
  }
  return cost;
}
function refSelection(input: number[]) {
  const a = [...input];
  const n = a.length;
  let cost = (n * (n - 1)) / 2;
  for (let i = 0; i < n - 1; i++) {
    const m = a.indexOf(Math.min(...a.slice(i)), i);
    if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; cost++; }
  }
  return cost;
}
function refMerge(input: number[]): { arr: number[]; cost: number } {
  if (input.length < 2) return { arr: input, cost: 0 };
  const h = input.length >> 1;
  const L = refMerge(input.slice(0, h)), R = refMerge(input.slice(h));
  const out: number[] = [];
  let cost = L.cost + R.cost, i = 0, j = 0;
  while (i < L.arr.length || j < R.arr.length) {
    if (i < L.arr.length && j < R.arr.length) { cost++; out.push(L.arr[i] <= R.arr[j] ? L.arr[i++] : R.arr[j++]); }
    else out.push(i < L.arr.length ? L.arr[i++] : R.arr[j++]);
    cost++;
  }
  return { arr: out, cost };
}
function refQuick(input: number[]) {
  const a = [...input];
  let cost = 0;
  const stack: [number, number][] = [[0, a.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    if (lo >= hi) continue;
    const pivot = a[hi];
    let store = lo;
    for (let j = lo; j < hi; j++) {
      cost++;
      if (a[j] < pivot) { if (store !== j) { [a[store], a[j]] = [a[j], a[store]]; cost++; } store++; }
    }
    if (store !== hi) { [a[store], a[hi]] = [a[hi], a[store]]; cost++; }
    stack.push([lo, store - 1], [store + 1, hi]);
  }
  return cost;
}
const ref = (algo: SortAlgo, input: number[]) =>
  algo === 'bubble' ? refBubble(input) : algo === 'insertion' ? refInsertion(input) : algo === 'selection' ? refSelection(input) : algo === 'merge' ? refMerge(input).cost : refQuick(input);

test('300 seeds: counts match independent implementations, unique winner with 10% margin', () => {
  const keys = new Set<string>();
  const variants = new Set<string>();
  const winners = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = sortRace.generate(seed);
    const q = p.params;
    assert.deepEqual(sortRace.generate(seed), p, 'deterministic');
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    const costs = q.lanes.map((l) => ref(l.algo, q.input));
    assert.deepEqual(q.lanes.map((l) => l.cost), costs, `seed ${seed} counts`);
    for (const l of q.lanes) {
      // Replay: frames end sorted; compares leave the array alone; moves change it; counts add up.
      assert.equal(l.frames.length, l.cost + 1);
      assert.equal(l.hl.length, l.cost);
      assert.deepEqual(l.frames[0], q.input);
      assert.deepEqual(l.frames[l.cost], [...q.input].sort((x, y) => x - y));
      l.kind.forEach((k, i) => {
        const same = l.frames[i].every((v, j) => v === l.frames[i + 1][j]);
        if (k === 'c') assert.ok(same);
        else assert.ok(!same || l.algo === 'merge', 'move changes bars');
      });
      assert.equal(l.compares + l.moves, l.cost);
      assert.deepEqual(trace(l.algo, q.input), l);
    }
    const sorted = [...costs].sort((x, y) => x - y);
    if (q.variant === 'last') {
      assert.equal(p.answerIndex, costs.indexOf(sorted[2]));
      assert.ok(sorted[2] >= sorted[1] * 1.1, `margin seed ${seed}`);
    } else {
      assert.equal(p.answerIndex, costs.indexOf(sorted[0]));
      assert.ok(sorted[1] >= sorted[0] * 1.1, `margin seed ${seed}`);
    }
    assert.equal(p.options![p.answerIndex!], NAME[q.lanes[p.answerIndex!].algo]);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    if (q.variant === 'nearly') {
      assert.ok(inversions(q.input) <= 3);
      assert.ok(['insertion', 'bubble'].includes(q.lanes[q.target].algo));
    }
    const lines = sortRace.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    keys.add(p.key);
    variants.add(q.variant);
    winners.add(q.lanes[q.target].algo);
  }
  assert.equal(variants.size, 3);
  assert.ok(winners.size >= 4, `winners ${[...winners]}`);
  assert.ok(keys.size >= 290, `only ${keys.size} distinct puzzles`);
});
