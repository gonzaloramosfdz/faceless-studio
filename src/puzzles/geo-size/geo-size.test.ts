import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geoSize } from './index';
import { areaCylindrical, areaMercatorByStrips, checkNumbers, close, find, latRange, textsOf } from '../geo-data/indep';

const IDS = ['h1', 'h2', 's0', 's1', 's2', 'f1'];

test('geo-size, 300 seeds: areas recomputed independently, unique answer, deterministic, varied', () => {
  const variants = new Set<string>(), keys = new Set<string>(), ideas = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = geoSize.generate(seed);
    const { variant, ids } = p.params;
    const [A, B] = ids.map(find);
    const [a, b] = [areaCylindrical(A), areaCylindrical(B)];
    assert.ok(A.size && B.size, 'subjects must be flagged safe');
    // stored areas agree with the independent formula
    assert.ok(close(p.params.areas[0], a, 0.02) && close(p.params.areas[1], b, 0.02), `stored area off, seed ${seed}`);
    const lines = geoSize.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), IDS);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.options![p.answerIndex!], p.answer);
    const areaOk = (m: RegExpMatchArray) => {
      const v = Number(m[1]) * (m[2] === 'million' ? 1e6 : 1e3);
      return [a, b].some((x) => close(v, x, 0.06));
    };
    const validators = [
      { re: /(\d+(?:\.\d)?) (million|thousand) square kilometers/, ok: areaOk, what: 'area' },
      { re: /(\d+(?:\.\d)?)(M|k) km²/, ok: (m: RegExpMatchArray) => areaOk([m[0], m[1], m[2] === 'M' ? 'million' : 'thousand'] as any), what: 'short area' },
    ];
    if (variant === 'trap') {
      const big = a > b ? A : B, flat = big === A ? B : A;
      assert.ok(Math.max(a, b) / Math.min(a, b) >= 1.1, 'true areas too close');
      assert.equal(p.answer, big.name);
      // flat-map order is the opposite of the true order (independent strip integral)
      const [ma, mb] = [areaMercatorByStrips(A), areaMercatorByStrips(B)];
      const mBig = big === A ? ma : mb, mFlat = big === A ? mb : ma;
      assert.ok(mFlat > mBig * 1.05, `flat map does not mislead, seed ${seed}`);
      assert.equal(p.params.looksBigger, flat.id);
      const mid = (c: typeof A) => { const [lo, hi] = latRange(c); return (lo + hi) / 2; };
      assert.ok(Math.abs(mid(big)) < Math.abs(mid(flat)), 'bigger one should sit nearer the equator');
      validators.push({
        re: /(\d+) degrees (north|south)/,
        ok: (m) => [A, B].some((c) => Math.abs((mid(c) < 0 ? -1 : 1) * Number(m[1]) - mid(c)) <= 1 && (m[2] === 'north') === mid(c) >= 0),
        what: 'latitude',
      });
    } else {
      const [small, big] = a < b ? [A, B] : [B, A];
      assert.equal(small.id, ids[0]);
      const ratio = areaCylindrical(big) / areaCylindrical(small);
      const n = p.params.n!;
      assert.ok(Math.abs(ratio - n) / n <= 0.1, `ratio ${ratio} vs ${n}`);
      assert.equal(p.answer, `${n} times`);
      validators.push({ re: /(\d+\.\d)\b/, ok: (m) => close(Number(m[1]), ratio, 0.06), what: 'ratio' });
      validators.push({ re: /(\d+) times/, ok: (m) => [n, n * 2, Math.ceil(n / 2)].includes(Number(m[1])), what: 'times' });
      validators.push({ re: /about (\d+)\b/, ok: (m) => Number(m[1]) === n, what: 'about n' });
      validators.push({ re: /× ?(\d+)/, ok: (m) => Number(m[1]) === n, what: 'times sign' });
    }
    checkNumbers(textsOf(p, lines), validators);
    assert.deepEqual(geoSize.generate(seed), p);
    variants.add(variant);
    keys.add(p.key);
    ideas.add(p.key.split(':').slice(0, 2).join(':'));
  }
  assert.equal(variants.size, 2);
  assert.equal(ideas.size, 2);
  assert.ok(keys.size > 100, `only ${keys.size} distinct keys`);
});
