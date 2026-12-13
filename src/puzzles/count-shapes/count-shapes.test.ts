import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countShapes } from './index';

type Seg = [number, number, number, number];
const EPS = 1e-9;

/** Independent method: work over triples (or pairs of pairs) of drawn LINES in floating point, not over vertex sets. */
function inter(a: Seg, b: Seg): [number, number] | null {
  const d1x = a[2] - a[0], d1y = a[3] - a[1], d2x = b[2] - b[0], d2y = b[3] - b[1];
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < EPS) return null;
  const t = ((b[0] - a[0]) * d2y - (b[1] - a[1]) * d2x) / den;
  const u = ((b[0] - a[0]) * d1y - (b[1] - a[1]) * d1x) / den;
  if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) return null;
  return [a[0] + t * d1x, a[1] + t * d1y];
}
function countTriangles(ls: Seg[]) {
  let c = 0;
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) for (let k = j + 1; k < ls.length; k++) {
    const a = inter(ls[i], ls[j]), b = inter(ls[j], ls[k]), d = inter(ls[i], ls[k]);
    if (!a || !b || !d) continue;
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (Math.abs(area) > EPS) c++;
  }
  return c;
}
function countRects(ls: Seg[], squaresOnly: boolean) {
  const dir = (s: Seg) => [s[2] - s[0], s[3] - s[1]];
  const par = (a: Seg, b: Seg) => Math.abs(dir(a)[0] * dir(b)[1] - dir(a)[1] * dir(b)[0]) < EPS;
  const perp = (a: Seg, b: Seg) => Math.abs(dir(a)[0] * dir(b)[0] + dir(a)[1] * dir(b)[1]) < EPS;
  const pairs: [number, number][] = [];
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (par(ls[i], ls[j])) pairs.push([i, j]);
  let c = 0;
  for (let x = 0; x < pairs.length; x++) for (let y = x + 1; y < pairs.length; y++) {
    const [a, b] = pairs[x], [cc, d] = pairs[y];
    if (!perp(ls[a], ls[cc])) continue;
    const ps = [inter(ls[a], ls[cc]), inter(ls[a], ls[d]), inter(ls[b], ls[cc]), inter(ls[b], ls[d])];
    if (ps.some((p) => !p)) continue;
    if (squaresOnly) {
      const side1 = Math.hypot(ps[0]![0] - ps[1]![0], ps[0]![1] - ps[1]![1]);
      const side2 = Math.hypot(ps[0]![0] - ps[2]![0], ps[0]![1] - ps[2]![1]);
      if (Math.abs(side1 - side2) > 1e-7) continue;
    }
    c++;
  }
  return c;
}

test('300 seeds: count agrees with an independent line-based count', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = countShapes.generate(seed);
    const q = p.params;
    const independent = q.what === 'triangle' ? countTriangles(q.lines) : countRects(q.lines, q.what === 'square');
    assert.equal(q.total, independent, `seed ${seed} ${p.key}`);
    assert.equal(q.shapes.length, independent);
    assert.equal(new Set(q.shapes.map((s) => JSON.stringify(s))).size, independent, 'shapes are distinct');
    assert.equal(Number(p.options![p.answerIndex!]), independent);
    assert.equal(p.answer, String(independent));
    assert.equal(new Set(p.options).size, 3);
    assert.ok(p.options!.every((o) => Number(o) > 0));
    const lines = countShapes.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    assert.ok(lines[3].text.includes(String(independent)));
    assert.deepEqual(countShapes.generate(seed), p);
    variants.add(q.variant);
    keys.add(p.key);
  }
  assert.equal(variants.size, 4);
  assert.ok(keys.size >= 30, `only ${keys.size} distinct figures`);
});
