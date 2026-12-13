// Independent checks for the data families. Reads data.json directly and formats numbers with its own code,
// so a bug in index.ts cannot hide here.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import type { Family, Puzzle } from '../../core/types';

type Ind = 'pop' | 'life' | 'gdp' | 'co2' | 'internet' | 'urban' | 'forest';
const J = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8'));
export const UN_COUNT = Object.keys(J.names).length;
export const val = (ind: Ind, iso: string, y: number): number | null => J.indicators[ind].values[iso]?.[y - J.indicators[ind].firstYear] ?? null;
export const last = (ind: Ind): number => J.indicators[ind].lastYear;
export const isUN = (iso: string) => iso in J.names;
export const countryName = (iso: string): string => J.names[iso];

/** Decimal-string rounding, half up, to d places. */
export function round(x: number, d: number): string {
  const [i, f = ''] = x.toFixed(12).split('.');
  const digits = BigInt(i + f.slice(0, d).padEnd(d, '0')) + (Number(f[d] ?? '0') >= 5 ? 1n : 0n);
  const s = digits.toString().padStart(d + 1, '0');
  return d === 0 ? s : `${s.slice(0, -d)}.${s.slice(-d)}`;
}
const dec3 = (v: number) => round(v, v >= 100 ? 0 : v >= 10 ? 1 : 2);
const comma = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** What the screen and the narration should say for one value. */
export function say(ind: Ind, v: number): { screen: string; spoken: string } {
  switch (ind) {
    case 'pop': {
      const unit = v >= 1e9 ? ['B', 'billion', 1e9] : v >= 1e6 ? ['M', 'million', 1e6] : ['K', 'thousand', 1e3];
      const n = dec3(v / (unit[2] as number));
      return { screen: `${n}${unit[0]}`, spoken: `${n} ${unit[1]}` };
    }
    case 'life': return { screen: `${round(v, 1)} yrs`, spoken: `${round(v, 1)} years` };
    case 'gdp': {
      const p = 10 ** Math.max(0, String(Math.floor(v)).length - 3);
      const r = comma(String(Math.round(v / p) * p));
      return { screen: `$${r}`, spoken: `${r} dollars` };
    }
    case 'co2': return { screen: `${dec3(v)} t`, spoken: `${dec3(v)} tonnes` };
    default: return { screen: `${round(v, 1)}%`, spoken: `${round(v, 1)} percent` };
  }
}
export const ratioText = (r: number) => `${r >= 10 ? String(Math.round(r)) : round(r, 1)} times`;
export const numbersIn = (t: string) => (t.replace(/CO2/g, 'CO').match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => x.replace(/,/g, ''));
const plain = (s: string) => numbersIn(s);

/** Every number token in `texts` must come from `allowed` (value strings the test computed itself). */
export function assertNumbers(texts: string[], allowed: Set<string>, what: string) {
  for (const t of texts) for (const n of numbersIn(t)) assert.ok(allowed.has(n), `${what}: unexpected number ${n} in "${t}"`);
}
export const tokensOf = (...strings: string[]) => new Set(strings.flatMap(plain));

/** Checks common to every data family. */
export function commonChecks(fam: Family<any>, seeds = 300) {
  const keys = new Set<string>();
  const variants = new Set<string>();
  const out: Puzzle<any>[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const p = fam.generate(seed);
    assert.deepEqual(fam.generate(seed), p, `not deterministic: seed ${seed}`);
    const parts = p.key.split(':');
    assert.ok(parts.length >= 3 && parts[0] === fam.id, `bad key ${p.key}`);
    assert.equal(p.options!.length, 3);
    assert.equal(new Set(p.options).size, 3, 'options must differ');
    assert.equal(p.options![p.answerIndex!], p.answer);
    assert.deepEqual(p.params.entries.map((e: any) => e.name), p.options, 'chart order must match option order');
    for (const e of p.params.entries) {
      assert.ok(isUN(e.iso), `not a UN member state: ${e.iso}`);
      assert.equal(e.name, countryName(e.iso));
    }
    const lines = fam.narrate(p);
    assert.deepEqual(lines.map((l) => l.id), ['h1', 'h2', 's0', 's1', 's2', 'f1']);
    assert.equal(lines.filter((l) => l.step !== undefined).length, p.stepCount);
    assert.ok(lines.every((l) => l.text.trim().length > 0 && !/undefined|NaN|null/.test(l.text)));
    keys.add(p.key);
    variants.add(`${parts[0]}:${parts[1]}`);
    out.push(p);
  }
  assert.ok(keys.size >= 200, `only ${keys.size} distinct keys in ${seeds} seeds`);
  return { variants, out };
}
