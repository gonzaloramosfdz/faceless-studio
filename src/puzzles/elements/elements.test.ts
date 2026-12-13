import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { elements, tablePos } from './index';

const raw = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8'));
const E: Record<string, any> = Object.fromEntries(raw.elements.map((e: any) => [e.name, e]));
const grp = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const c = (k: number) => `${grp(k - 273.15)} °C`;
const gap = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b);

test('vendored data matches PubChem values read off the periodic table', () => {
  assert.equal(raw.elements.length, 118);
  assert.equal(E.Iron.z, 26);
  assert.equal(E.Gold.symbol, 'Au');
  assert.equal(E.Mercury.meltK, 234.32);
  assert.equal(E.Tungsten.meltK, 3695);
  assert.equal(E.Hydrogen.weight, 1.008);
  assert.match(raw.source, /pubchem/);
});

test('periodic table layout: unique cells, known anchors', () => {
  const seen = new Set(raw.elements.map((e: any) => { const p = tablePos(e.z); return `${p.row},${p.col}`; }));
  assert.equal(seen.size, 118);
  assert.deepEqual(tablePos(1), { row: 0, col: 0 });
  assert.deepEqual(tablePos(2), { row: 0, col: 17 });
  assert.deepEqual(tablePos(26), { row: 3, col: 7 });
  assert.deepEqual(tablePos(79), { row: 5, col: 10 });
  assert.deepEqual(tablePos(118), { row: 6, col: 17 });
});

test('300 seeds: answers recomputed from the vendored data, margins at least 10%', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = elements.generate(seed);
    const q = p.params;
    variants.add(q.variant);
    keys.add(p.key);
    assert.ok(p.key.startsWith(`elements:${q.variant}:`));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3);
    assert.equal(p.answer, p.options![p.answerIndex!]);
    const els = p.options!.map((n) => E[n]);
    assert.ok(els.every((e) => e.z <= 92 && e.z !== 2 || q.variant !== 'melts'));
    const val = (e: any) => (q.variant === 'heavier' ? e.weight : q.variant === 'melts' ? e.meltK : q.variant === 'boils' ? e.boilK : e.z);
    const vs = els.map(val);
    assert.ok(vs.every((v) => typeof v === 'number' && v > 0), 'listed value exists');
    const wantMax = ['heavier', 'last', 'more'].includes(q.dir);
    const best = wantMax ? Math.max(...vs) : Math.min(...vs);
    assert.equal(vs[p.answerIndex!], best);
    assert.equal(vs.filter((v) => v === best).length, 1);
    vs.forEach((v, i) => i !== p.answerIndex && assert.ok(gap(v, best) >= 0.1, `margin ${v} vs ${best}`));
    q.rows.forEach((r, i) => {
      assert.equal(r.label, els[i].name);
      assert.equal(r.symbol, els[i].symbol);
      assert.equal(r.z, els[i].z);
      const expect = q.variant === 'heavier' ? `${els[i].weight} u` : q.variant === 'protons' ? `${els[i].z} protons` : c(vs[i]);
      assert.equal(r.text, expect);
    });
    const lines = elements.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => !/undefined|NaN/.test(l.text)));
    assert.ok(!lines.some((l) => /°|\bu\b/.test(l.text)));
    const text = lines.map((l) => l.text).join(' ');
    const w = els[p.answerIndex!];
    assert.ok(text.includes(w.name));
    if (q.variant === 'heavier') els.forEach((e) => assert.ok(text.includes(`${e.weight} atomic mass units`)));
    if (q.variant === 'protons') els.forEach((e) => assert.ok(text.includes(`${e.name} has ${e.z}`)));
    if (q.variant === 'melts' || q.variant === 'boils') els.forEach((e) => assert.ok(text.includes(`${grp(val(e) - 273.15)} degrees Celsius`)));
    assert.ok(q.fact.includes(w.name));
    assert.deepEqual(elements.generate(seed), p);
  }
  assert.equal(variants.size, 4);
  assert.ok(keys.size >= 250, `only ${keys.size} distinct keys`);
});
