import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geoLength } from './index';
import { KM_DEG, checkNumbers, close, find, latRange, textsOf } from '../geo-data/indep';

const IDS = ['h1', 'h2', 's0', 's1', 's2', 'f1'];
const span = (id: string) => { const [lo, hi] = latRange(find(id)); return hi - lo; };

test('geo-length, 300 seeds: latitudes recomputed independently, unique answer, deterministic, varied', () => {
  const variants = new Set<string>(), keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = geoLength.generate(seed);
    const { variant, ids } = p.params;
    assert.ok(ids.every((id) => find(id).size), 'subjects must be flagged safe');
    const lines = geoLength.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), IDS);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.equal(new Set(p.options).size, p.options!.length);
    assert.equal(p.options![p.answerIndex!], p.answer);
    const hiOf = (id: string) => latRange(find(id))[1], loOf = (id: string) => latRange(find(id))[0];
    const latTok = (m: RegExpMatchArray) => (m[2] === 'north' ? 1 : -1) * Number(m[1]);
    const validators = [
      { re: /(\d+) degrees (north|south)/, ok: (m: RegExpMatchArray) => ids.some((id) => Math.abs(latTok(m) - hiOf(id)) <= 0.6 || Math.abs(latTok(m) - loOf(id)) <= 0.6), what: 'latitude' },
      { re: /(\d+) degrees of latitude/, ok: (m: RegExpMatchArray) => ids.some((id) => Math.abs(Number(m[1]) - span(id)) <= 1), what: 'span' },
      { re: /(\d+) degrees/, ok: (m: RegExpMatchArray) => ids.some((id) => Math.abs(Number(m[1]) - span(id)) <= 1), what: 'span degrees' },
      { re: /(\d+)° (?:of latitude|×)/, ok: (m: RegExpMatchArray) => ids.some((id) => Math.abs(Number(m[1]) - span(id)) <= 1), what: 'span °' },
      { re: /(\d+)° (?:north|south)/, ok: () => true, what: 'unused' },
      { re: /\b111 (?:km|kilometers)/, ok: () => Math.round(KM_DEG) === 111, what: 'km per degree' },
      { re: /([\d,]+) (?:km|kilometers)/, ok: (m: RegExpMatchArray) => ids.some((id) => Math.abs(Number(m[1].replace(/,/g, '')) - span(id) * KM_DEG) <= 70), what: 'km' },
      { re: /about ([\d,]+)\./, ok: (m: RegExpMatchArray) => ids.some((id) => Math.abs(Number(m[1].replace(/,/g, '')) - span(id) * KM_DEG) <= 70), what: 'km tail' },
    ];
    if (variant === 'longer') {
      const [a, b] = ids;
      const [sa, sb] = [span(a), span(b)];
      assert.ok(Math.abs(sa - sb) >= 2.5 && Math.max(sa, sb) / Math.min(sa, sb) >= 1.15, 'margin too thin');
      assert.equal(p.answer, find(sa > sb ? a : b).name);
      validators.push({ re: /(\d+)°, /, ok: (m) => ids.some((id) => Math.abs(Number(m[1]) - span(id)) <= 1), what: 'fact deg' });
      checkNumbers(textsOf(p, lines), validators);
    } else if (variant === 'farthest-north') {
      const his = ids.map(hiOf);
      const sorted = [...his].sort((x, y) => y - x);
      assert.ok(sorted[0] - sorted[1] >= 2.5 && sorted[1] - sorted[2] >= 2.5, 'margin too thin');
      assert.equal(p.answer, find(ids[his.indexOf(sorted[0])]).name);
      checkNumbers(textsOf(p, lines), validators);
    } else {
      const [id] = ids;
      const km = span(id) * KM_DEG;
      const parse = (o: string) => Number(o.replace(/[, km]/g, ''));
      assert.ok(Math.abs(parse(p.answer) - km) <= 70);
      for (const o of p.options!) if (o !== p.answer) assert.ok(Math.abs(parse(o) - km) / km >= 0.3, `distractor ${o} too close to ${km}`);
      const texts = textsOf(p, lines).filter((t) => !p.options!.includes(t) || t === p.answer);
      checkNumbers(texts, validators);
    }
    assert.deepEqual(geoLength.generate(seed), p);
    variants.add(variant);
    keys.add(p.key);
  }
  assert.equal(variants.size, 3);
  assert.ok(keys.size > 100, `only ${keys.size} distinct keys`);
});
