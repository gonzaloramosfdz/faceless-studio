import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { countries, outlineAreaKm2, SOURCE } from './index';
import { all, areaCylindrical, latRange, minGap } from './indep';

const BANNED = /kosovo|taiwan|western sahara|palestin|somaliland|cyprus|kashmir|crimea|abkhaz|ossetia|transnistria|north cyprus|nagorno|hong kong|macao|gaza|west bank/i;

test('data: no disputed or partly recognised territory, sane areas and latitudes', () => {
  assert.ok(SOURCE.includes('Natural Earth'));
  assert.ok(statSync(new URL('./countries.json', import.meta.url)).size < 1.5e6, 'vendored data over 1.5 MB');
  for (const c of all) {
    assert.ok(!BANNED.test(c.name), c.name);
    assert.ok(!['TWN', 'XKX', 'ESH', 'PSE', 'SOL', 'CYN'].includes(c.id), c.id);
    if (c.area >= 20000) {
      const rel = Math.abs(areaCylindrical(c) / c.area - 1);
      assert.ok(rel < 0.02, `${c.id} area off by ${rel}`);
    }
    if (c.size) {
      const [lo, hi] = latRange(c);
      assert.ok(Math.abs(lo - c.lat[0]) <= 0.05 && Math.abs(hi - c.lat[1]) <= 0.05, `${c.id} lat range`);
    }
    // Borders are symmetric and only name other countries in the data set.
    for (const n of c.borders ?? []) {
      assert.ok(all.some((x) => x.id === n), `${c.id} neighbour ${n} missing`);
      const back = all.find((x) => x.id === n)!;
      if (back.borders) assert.ok(back.borders.includes(c.id), `${c.id}<->${n} not symmetric`);
    }
  }
  assert.ok(countries.filter((c) => c.size).length >= 40);
  assert.ok(countries.filter((c) => c.borders && c.borders.length >= 2).length >= 40);
  // The two area formulas agree on a few known sizes of different shape.
  assert.ok(Math.abs(outlineAreaKm2(countries.find((c) => c.id === 'BRA')!) / 8.5e6 - 1) < 0.03);
});

test('data: neighbour lists agree with an independent geometric check (touching outlines, point-to-segment distance)', () => {
  for (const s of all.filter((c) => c.borders)) {
    for (const m of all) {
      if (m.id === s.id) continue;
      const gap = minGap(s, m);
      if (s.borders!.includes(m.id)) assert.ok(gap < 0.01, `${s.id} lists ${m.id} but gap is ${gap}`);
      else assert.ok(gap > 0.02, `${s.id} does not list ${m.id} but gap is ${gap}`);
    }
  }
});

import { geoSize } from '../geo-size';
import { geoLength } from '../geo-length';
import { geoBorders } from '../geo-borders';
test('no excluded or disputed territory appears in any text of any of 300 seeds', () => {
  for (const fam of [geoSize, geoLength, geoBorders] as any[])
    for (let seed = 1; seed <= 300; seed++) {
      const p = fam.generate(seed);
      const texts = [p.question, p.answer, p.params.fact, ...(p.options ?? []), ...fam.narrate(p).map((l: any) => l.text)];
      for (const t of texts) assert.ok(!BANNED.test(t), `${fam.id} seed ${seed}: ${t}`);
    }
});
