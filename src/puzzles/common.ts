// Small helpers shared by the data and math families (space, elements, money-math).
import type { rng } from '../core/rng';

export type Rng = ReturnType<typeof rng>;

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const comma = (n: number) => Math.round(n).toLocaleString('en-US');

/** Smallest relative gap between any two values: |a-b| / max(a,b). */
export function minRelGap(values: number[]): number {
  let m = Infinity;
  for (let i = 0; i < values.length; i++)
    for (let j = i + 1; j < values.length; j++) m = Math.min(m, Math.abs(values[i] - values[j]) / Math.max(Math.abs(values[i]), Math.abs(values[j])));
  return m;
}

/**
 * Three numeric options: the truth plus two wrong values (truth times a factor).
 * The three shown strings differ and the three numbers sit at least 25% apart.
 */
export function scaledOptions(r: Rng, truth: number, fmt: (x: number) => string, factors = [0.5, 0.7, 1.4, 2]) {
  for (let tries = 0; tries < 50; tries++) {
    const f = r.shuffle(factors).slice(0, 2);
    const vals = [truth, truth * f[0], truth * f[1]];
    const txt = vals.map(fmt);
    if (new Set(txt).size === 3 && minRelGap(vals) >= 0.25) {
      const order = r.shuffle([0, 1, 2]);
      return { options: order.map((i) => txt[i]), answerIndex: order.indexOf(0), values: order.map((i) => vals[i]) };
    }
  }
  throw new Error(`no distinct options for ${truth}`);
}
