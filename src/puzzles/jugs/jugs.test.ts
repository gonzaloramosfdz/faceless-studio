import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jugs } from './index';
import type { JugsParams } from './index';

/** Independent solver for jugs: relax distances over every level combination until nothing changes. */
function jugDistance(caps: number[], start: number[], target: number, fillEmpty: boolean): number {
  const key = (s: number[]) => s.join('/');
  const dist = new Map<string, number>([[key(start), 0]]);
  const states = new Map<string, number[]>([[key(start), start]]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [k, s] of [...states]) {
      const d = dist.get(k)!;
      const outs: number[][] = [];
      caps.forEach((c, i) => {
        if (fillEmpty) {
          const f = [...s]; f[i] = c; outs.push(f);
          const e = [...s]; e[i] = 0; outs.push(e);
        }
        caps.forEach((c2, j) => {
          if (i === j) return;
          const amt = Math.min(s[i], c2 - s[j]);
          const q = [...s]; q[i] -= amt; q[j] += amt; outs.push(q);
        });
      });
      for (const o of outs) {
        if (key(o) === k) continue;
        const ok = key(o);
        if (!dist.has(ok) || dist.get(ok)! > d + 1) { dist.set(ok, d + 1); states.set(ok, o); changed = true; }
      }
    }
  }
  let best = Infinity;
  for (const [k, s] of states) if (s.includes(target)) best = Math.min(best, dist.get(k)!);
  return best;
}

/** Independent river solver: enumerate all (far mask, boat side) states, relax edges to a fixed point. */
function riverDistance(n: number, eats: [number, number][], room: number): number {
  const full = (1 << n) - 1;
  const popcount = (x: number) => x.toString(2).replace(/0/g, '').length;
  const okBank = (mask: number) => !eats.some(([a, b]) => mask & (1 << a) && mask & (1 << b));
  const legal = (far: number, boatFar: number) => okBank(boatFar ? full & ~far : far);
  const d: number[][] = [new Array(1 << n).fill(Infinity), new Array(1 << n).fill(Infinity)];
  d[0][0] = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (let side = 0; side < 2; side++) for (let far = 0; far <= full; far++) {
      const cur = d[side][far];
      if (cur === Infinity) continue;
      const bank = side ? far : full & ~far;
      for (let c = bank; ; c = (c - 1) & bank) {
        if (popcount(c) <= room) {
          const nf = far ^ c, ns = 1 - side;
          if (legal(nf, ns) && d[ns][nf] > cur + 1) { d[ns][nf] = cur + 1; changed = true; }
        }
        if (c === 0) break;
      }
    }
  }
  return d[1][full];
}

test('300 seeds: shortest step counts agree with an independent solver', () => {
  const keys = new Set<string>();
  const variants = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = jugs.generate(seed);
    const q = p.params as JugsParams;
    assert.deepEqual(jugs.generate(seed), p, 'deterministic');
    let truth: number;
    if (q.variant === 'river') {
      truth = riverDistance(q.items.length, q.eats, q.room);
      // replay the stored plan
      let far = 0, boatFar = false;
      const full = (1 << q.items.length) - 1;
      for (const m of q.river) {
        assert.ok(m.carry.length <= q.room);
        for (const i of m.carry) { assert.equal(((far >> i) & 1) === 1, boatFar, 'carried item is on the boat bank'); far ^= 1 << i; }
        boatFar = !boatFar;
        const unattended: number = boatFar ? full & ~far : far;
        assert.ok(!q.eats.some(([a, b]) => unattended & (1 << a) && unattended & (1 << b)), 'plan is safe');
      }
      assert.ok(far === full && boatFar);
    } else {
      truth = jugDistance(q.caps, q.start, q.target, q.variant === 'measure');
      let s = q.start;
      for (const m of q.moves) {
        assert.equal(m.state.reduce((a, b) => a + b, 0), q.variant === 'measure' || m.kind === 'pour' ? m.state.reduce((a, b) => a + b, 0) : -1);
        m.state.forEach((v, i) => assert.ok(v >= 0 && v <= q.caps[i]));
        if (m.kind === 'pour') assert.equal(m.state.reduce((a, b) => a + b, 0), s.reduce((a, b) => a + b, 0), 'pour keeps water');
        s = m.state;
      }
      assert.ok(s.includes(q.target));
    }
    assert.equal(q.steps, truth, `seed ${seed}`);
    assert.equal(p.answer, String(truth));
    assert.equal(p.options![p.answerIndex!], String(truth));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.ok(p.options!.every((o) => Number(o) >= 1));
    const lines = jugs.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.ok(lines.every((l) => l.text.length > 5 && !/undefined|NaN/.test(l.text)));
    keys.add(p.key);
    variants.add(q.variant);
  }
  assert.equal(variants.size, 3);
  assert.ok(keys.size >= 120, `only ${keys.size} distinct puzzles`);
});
