import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { space } from './index';

const raw = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8'));
const D: Record<string, any> = Object.fromEntries(raw.bodies.map((b: any) => [b.name, b]));
const C = 299792.458;
const group = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

test('vendored data matches values read off the NASA Planetary Fact Sheet', () => {
  assert.equal(D.Jupiter.diameterKm, 142984);
  assert.equal(D.Earth.diameterKm, 12756);
  assert.equal(D.Earth.gravity, 9.8);
  assert.equal(D.Jupiter.gravity, 23.1);
  assert.equal(D.Moon.gravity, 1.6);
  assert.equal(D.Venus.dayHours, 2802.0);
  assert.equal(D.Neptune.sunDistMKm, 4515.0);
  assert.match(raw.source, /nssdc\.gsfc\.nasa\.gov/);
});

test('300 seeds: every number is recomputed from the vendored data', () => {
  const variants = new Set<string>();
  const keys = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const p = space.generate(seed);
    const q = p.params;
    variants.add(q.variant);
    keys.add(p.key);
    assert.ok(p.key.startsWith(`space:${q.variant}:`));
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3, 'options distinct');
    assert.equal(p.answer, p.options![p.answerIndex!]);
    assert.equal(p.options!.filter((o) => o === p.answer).length, 1, 'unique answer');
    assert.match(q.source, /NASA/);
    const lines = space.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => l.text.length > 3 && !/undefined|NaN|\{|\}/.test(l.text)));
    assert.ok(!lines.some((l) => /\bkm\b|\bkg\b|m\/s|÷|×/.test(l.text)), 'narration spells out units');
    const text = lines.map((l) => l.text).join(' ');
    assert.deepEqual(space.generate(seed), p);

    if (q.variant === 'fit') {
      const ratio = D[q.big!].diameterKm / D[q.small!].diameterKm;
      assert.ok(ratio >= 2.5 && ratio <= 25);
      assert.ok(Math.abs(q.ratio! - ratio) < 1e-12);
      assert.equal(p.answer, ratio.toFixed(1));
      const nums = p.options!.map(Number);
      const sorted = [...nums].sort((a, b) => a - b);
      assert.ok(sorted[1] / sorted[0] >= 1.2 && sorted[2] / sorted[1] >= 1.2, 'options spread');
      assert.ok(q.fact.includes(group(D[q.big!].diameterKm)) && q.fact.includes(group(D[q.small!].diameterKm)) && q.fact.endsWith(ratio.toFixed(1)));
      assert.ok(text.includes(ratio.toFixed(1)) && text.includes(group(D[q.big!].diameterKm)));
    } else if (q.variant === 'weigh') {
      const ws = p.options!.map((n) => 60 * D[n].gravity);
      const best = q.dir === 'most' ? Math.max(...ws) : Math.min(...ws);
      assert.equal(ws[p.answerIndex!], best);
      const others = ws.filter((_, i) => i !== p.answerIndex);
      others.forEach((o) => assert.ok(Math.abs(o - best) / Math.max(o, best) >= 0.1, 'margin >= 10%'));
      q.rows.forEach((r, i) => {
        assert.equal(r.label, p.options![i]);
        assert.equal(r.text, `${group(ws[i])} N`);
      });
      assert.ok(text.includes(group(best)) && q.fact.includes(group(best)) && q.fact.includes(String(D[p.answer].gravity)));
    } else if (q.variant === 'day') {
      const hs = p.options!.map((n) => D[n].dayHours);
      const best = q.dir === 'longest' ? Math.max(...hs) : Math.min(...hs);
      assert.equal(hs[p.answerIndex!], best);
      hs.filter((_, i) => i !== p.answerIndex).forEach((o) => assert.ok(Math.abs(o - best) / Math.max(o, best) >= 0.1));
      const show = (h: number) => (h >= 48 ? `${(h / 24).toFixed(1)} days` : `${h.toFixed(1)} hours`);
      q.rows.forEach((r, i) => assert.equal(r.text, show(hs[i])));
      assert.ok(text.includes(show(best)));
    } else {
      const d = D[q.planet!];
      assert.ok(d.sunDistMKm > 0);
      const sec = (d.sunDistMKm * 1e6) / C;
      assert.ok(Math.abs(q.seconds! - sec) < 1e-6);
      assert.ok(sec > 150 && sec < 16000);
      const show = (s: number) => (s < 6000 ? `${(s / 60).toFixed(1)} min` : `${(s / 3600).toFixed(1)} hours`);
      assert.equal(p.answer, show(sec));
      assert.ok(text.includes(show(sec)) && text.includes(group(sec)));
      assert.ok(q.fact.endsWith(show(sec)));
    }
  }
  assert.equal(variants.size, 4);
  assert.ok(keys.size >= 80, `only ${keys.size} distinct keys`);
});
