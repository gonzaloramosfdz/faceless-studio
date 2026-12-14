import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spotDiff, PALETTE, MIN_SIZE, MIN_COLOUR_DIST, MIN_SIZE_RATIO, MIN_MOVE, type Scene } from './index';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Independent comparison of two object lists: what differs, found by walking both lists. */
function compare(a: Scene, b: Scene) {
  const found: { id: number; type: string }[] = [];
  for (const o of a.objs) {
    const q = b.objs.find((x) => x.id === o.id);
    if (!q) {
      found.push({ id: o.id, type: 'missing' });
      continue;
    }
    assert.equal(q.kind, o.kind);
    const changes: string[] = [];
    if (q.c !== o.c) {
      changes.push('colour');
      const [p, r] = [rgb(PALETTE[o.c]), rgb(PALETTE[q.c])];
      assert.ok(Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) >= MIN_COLOUR_DIST, 'colours too alike');
    }
    if (q.s !== o.s) {
      changes.push('size');
      assert.ok(Math.max(q.s / o.s, o.s / q.s) >= MIN_SIZE_RATIO, 'size change too small');
    }
    if (q.x !== o.x || q.y !== o.y) {
      changes.push('position');
      assert.ok(Math.hypot(q.x - o.x, q.y - o.y) >= MIN_MOVE, 'move too small');
    }
    assert.ok(changes.length <= 1, `object ${o.id} changed in several ways`);
    if (changes.length) found.push({ id: o.id, type: changes[0] });
    if (changes.length) assert.ok(Math.min(o.s, q.s) >= 8 && Math.max(o.s, q.s) >= MIN_SIZE, 'object too small to see');
  }
  // An object only in b counts as a difference too (the comparison works in both directions).
  for (const q of b.objs) if (!a.objs.some((o) => o.id === q.id)) found.push({ id: q.id, type: 'missing' });
  return found.sort((x, y) => x.id - y.id);
}

test('300 seeds: recorded differences match an independent comparison of the object lists', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  const types = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = spotDiff.generate(seed);
    const { variant, scenes, diffs, odd } = p.params;
    variants.add(variant);
    keys.add(p.key);
    assert.ok(p.key.startsWith(`spot-diff:${variant}:`));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    assert.ok(scenes[0].objs.length >= 9 || variant === 'panel');
    for (const s of scenes) {
      assert.ok(s.objs.length >= 4 && s.objs.length <= 14);
      // no two shapes overlap
      s.objs.forEach((a, i) => s.objs.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.55 * (a.s + b.s), `seed ${seed}: overlap`)));
    }
    if (variant === 'panel') {
      assert.equal(scenes.length, 3);
      const d = [compare(scenes[0], scenes[1]), compare(scenes[0], scenes[2]), compare(scenes[1], scenes[2])];
      const diffPairs = d.map((x) => x.length > 0);
      // Exactly one panel differs from the other two, which match each other.
      const oddFound = [0, 1, 2].filter((i) => {
        const others = [0, 1, 2].filter((j) => j !== i);
        return compare(scenes[others[0]], scenes[others[1]]).length === 0 && compare(scenes[i], scenes[others[0]]).length > 0;
      });
      assert.deepEqual(oddFound, [odd], `seed ${seed}`);
      assert.equal(p.answerIndex, odd);
      const others = [0, 1, 2].filter((j) => j !== odd);
      const found = compare(scenes[others[0]], scenes[odd]);
      assert.deepEqual(found, diffs.map((x) => ({ id: x.id, type: x.type })).sort((x, y) => x.id - y.id));
      assert.ok(diffs.length >= 1 && diffs.length <= 2);
      void diffPairs;
    } else {
      assert.equal(scenes.length, 2);
      const found = compare(scenes[0], scenes[1]);
      assert.deepEqual(found, diffs.map((x) => ({ id: x.id, type: x.type })).sort((x, y) => x.id - y.id));
      assert.equal(new Set(found.map((f) => f.id)).size, found.length);
      if (variant === 'count') {
        assert.ok(found.length >= 3 && found.length <= 5);
        assert.equal(p.options![p.answerIndex!], String(found.length));
        assert.equal(p.options!.filter((o) => o === String(found.length)).length, 1);
      } else {
        assert.equal(found.length, 1);
        const label = { colour: 'A colour', missing: 'A missing object', size: 'A size', position: 'A moved object' }[found[0].type]!;
        assert.equal(p.options![p.answerIndex!], label);
      }
    }
    diffs.forEach((x) => {
      types.add(x.type);
      assert.ok(x.r >= 8, 'ring must be big enough to see');
    });
    const lines = spotDiff.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => l.text.length > 10 && !/undefined|NaN|\{/.test(l.text)));
    assert.deepEqual(spotDiff.generate(seed), p);
  }
  assert.equal(variants.size, 3);
  assert.equal(types.size, 4);
  assert.ok(keys.size >= 290, `only ${keys.size} distinct keys`);
  void MIN_SIZE;
});
