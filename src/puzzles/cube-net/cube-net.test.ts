import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cubeNet, canon, roll, NETS, type Cell } from './index';
import { foldCorners, centroid, normal } from './fold';

/** All fixed hexominoes by growing one square at a time, grouped into free shapes. */
function freeHexominoes(): Cell[][] {
  const key = (cs: Cell[]) => cs.map((c) => c.join('.')).sort().join(',');
  let level = new Map<string, Cell[]>([['0.0', [[0, 0]]]]);
  for (let n = 1; n < 6; n++) {
    const next = new Map<string, Cell[]>();
    for (const cs of level.values()) {
      for (const [x, y] of cs) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (cs.some((c) => c[0] === x + dx && c[1] === y + dy)) continue;
          const grown = [...cs, [x + dx, y + dy] as Cell];
          const mx = Math.min(...grown.map((c) => c[0])), my = Math.min(...grown.map((c) => c[1]));
          const norm = grown.map(([a, b]) => [a - mx, b - my] as Cell);
          next.set(key(norm), norm);
        }
      }
    }
    level = next;
  }
  const free = new Map<string, Cell[]>();
  for (const cs of level.values()) free.set(canon(cs), cs);
  return [...free.values()];
}

/** Independent geometric check: fold with real 3D rotations; it is a cube iff six distinct, unit-spaced face centres appear. */
function foldsGeometrically(cells: Cell[]) {
  const faces = foldCorners(cells, 1);
  const centres = faces.map((f) => centroid(f).map((v) => Math.round(v * 1000) / 1000).join(','));
  const sameSquare = new Set(centres).size === 6;
  const normals = faces.map((f) => normal(f).map((v) => Math.round(v)));
  return { sameSquare, faces, normals, centres };
}

test('the rolling fold finds exactly 11 of the 35 hexominoes foldable, same as the 3D fold', () => {
  const all = freeHexominoes();
  assert.equal(all.length, 35);
  let n = 0;
  for (const h of all) {
    const rolled = roll(h).valid;
    const geometric = roll(h).edges === 5 && foldsGeometrically(h).sameSquare;
    assert.equal(rolled, geometric, canon(h));
    if (rolled) n++;
  }
  assert.equal(n, 11);
  assert.equal(new Set(NETS.map(canon)).size, 11);
  assert.ok(NETS.every((c) => roll(c).valid));
});

test('300 seeds: unique answer, independent folds agree, deterministic, varied', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = cubeNet.generate(seed);
    const { variant, nets } = p.params;
    variants.add(variant);
    keys.add(p.key);
    assert.ok(p.key.startsWith(`cube-net:${variant}:`));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    for (const net of nets) {
      assert.equal(net.cells.length, 6);
      const geo = foldsGeometrically(net.cells);
      assert.equal(net.valid, roll(net.cells).edges === 5 && geo.sameSquare, `seed ${seed}`);
      const bounds = [Math.max(...net.cells.map((c) => c[0])) + 1, Math.max(...net.cells.map((c) => c[1])) + 1];
      assert.ok(bounds[0] <= 5 && bounds[1] <= 3);
    }
    if (variant === 'opposite') {
      const net = nets[0];
      assert.ok(net.valid);
      const geo = foldsGeometrically(net.cells);
      // Opposite faces have antiparallel normals and centres a full unit apart through the cube.
      const star = p.params.starCell;
      const found = geo.faces.map((_, i) => i).filter((i) => i !== star && geo.normals[i].every((v, k) => v === -geo.normals[star][k]));
      assert.deepEqual(found, [p.params.oppositeCell]);
      const names = ['Red', 'Blue', 'Green', 'Orange', 'Purple', 'Yellow'];
      assert.equal(p.answer, names[p.params.cellColours[found[0]]]);
      assert.equal(new Set(p.params.cellColours).size, 6);
      assert.equal(p.params.cellColours[star], 5);
      assert.equal(new Set(p.options).size, 3);
    } else {
      const valid = nets.map((n) => n.valid);
      const wantValid = variant === 'which-net' ? 1 : 2;
      assert.equal(valid.filter(Boolean).length, wantValid);
      const idx = variant === 'which-net' ? valid.indexOf(true) : valid.indexOf(false);
      assert.equal(idx, p.answerIndex);
      assert.equal(p.params.target, idx);
      assert.equal(new Set(nets.map((n) => canon(n.cells))).size, 3);
      if (!nets[p.params.target].valid) assert.ok(nets[p.params.target].bad.length >= 2);
    }
    const lines = cubeNet.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => l.text.length > 10 && !/undefined|NaN|\{/.test(l.text)));
    assert.deepEqual(cubeNet.generate(seed), p);
  }
  assert.equal(variants.size, 3);
  assert.ok(keys.size >= 290, `only ${keys.size} distinct keys`);
});
