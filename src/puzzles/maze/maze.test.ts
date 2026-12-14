import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maze, type MazeParams } from './index';

/** Independent check: draw the maze as a (2h+1) x (2w+1) bitmap of wall pixels and flood fill it. */
function bitmap(p: MazeParams) {
  const rows = 2 * p.h + 1;
  const cols = 2 * p.w + 1;
  const wall = Array.from({ length: rows }, () => Array(cols).fill(true));
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      wall[2 * y + 1][2 * x + 1] = false;
      if (x < p.w - 1 && p.right[y][x]) wall[2 * y + 1][2 * x + 2] = false;
      if (y < p.h - 1 && p.down[y][x]) wall[2 * y + 2][2 * x + 1] = false;
    }
  }
  return wall;
}
function fill(wall: boolean[][], x: number, y: number) {
  const dist = wall.map((row) => row.map(() => -1));
  const stack: [number, number][] = [[2 * x + 1, 2 * y + 1]];
  dist[2 * y + 1][2 * x + 1] = 0;
  while (stack.length) {
    const [cx, cy] = stack.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (ny < 0 || nx < 0 || ny >= wall.length || nx >= wall[0].length || wall[ny][nx] || dist[ny][nx] >= 0) continue;
      dist[ny][nx] = dist[cy][cx] + 1;
      stack.push([nx, ny]);
    }
  }
  return dist;
}

test('300 seeds: exactly one point connects (or the shortest wins) per an independent flood fill', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = maze.generate(seed);
    const m = p.params;
    variants.add(m.variant);
    keys.add(p.key);
    assert.ok(p.key.startsWith(`maze:${m.variant}:`));
    const dist = fill(bitmap(m), m.anchor.x, m.anchor.y);
    const d = m.pts.map((pt) => dist[2 * pt.y + 1][2 * pt.x + 1]); // pixel distance = 2 x steps
    assert.equal(p.options!.length, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    assert.equal(new Set(m.pts.map((pt) => `${pt.x},${pt.y}`)).size, 3, 'points must differ');
    if (m.variant === 'shortest') {
      assert.ok(d.every((v) => v > 0), `seed ${seed}: all must connect`);
      const sorted = [...d].sort((a, b) => a - b);
      assert.ok(sorted[1] >= sorted[0] * 1.15, `seed ${seed}: margin under 15%`);
      assert.equal(d.indexOf(sorted[0]), p.answerIndex);
      assert.deepEqual(m.lengths, d.map((v) => v / 2));
    } else {
      const reach = d.map((v) => v >= 0);
      assert.equal(reach.filter(Boolean).length, 1, `seed ${seed}: ${reach}`);
      assert.equal(reach.indexOf(true), p.answerIndex);
      assert.equal(m.lengths[p.answerIndex!], d[p.answerIndex!] / 2);
    }
    // Every walk moves one open step at a time, and the right runner ends on the anchor.
    m.walks.forEach((w, i) => {
      for (let k = 1; k < w.length; k++) {
        const [ax, ay] = w[k - 1], [bx, by] = w[k];
        assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1);
        const wall = bitmap(m);
        assert.equal(wall[ay + by + 1][ax + bx + 1], false, `seed ${seed}: walk crosses a wall`);
      }
      const goal: [number, number] = m.variant === 'exit' ? [m.pts[i].x, m.pts[i].y] : [m.anchor.x, m.anchor.y];
      const end = w[w.length - 1];
      if (i === p.answerIndex || m.variant === 'shortest') assert.deepEqual(end, goal);
      else assert.notDeepEqual(end, goal);
    });
    if (m.variant !== 'shortest') m.flash.forEach((f, i) => assert.equal(f.length > 0, i !== p.answerIndex));
    const lines = maze.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => l.text.length > 10 && !/undefined|NaN|\{/.test(l.text)));
    assert.deepEqual(maze.generate(seed), p);
  }
  assert.equal(variants.size, 4);
  assert.ok(keys.size >= 290, `only ${keys.size} distinct keys`);
});
