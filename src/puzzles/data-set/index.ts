// Shared access to the pinned World Bank data (data.json) plus number formatting used on screen and in narration.
// Every fact in the data families comes from here; nothing is typed in by hand or taken from an LLM.
import raw from './data.json';

export type IndKey = 'pop' | 'life' | 'gdp' | 'co2' | 'internet' | 'urban' | 'forest';
interface Series { code: string; name: string; firstYear: number; lastYear: number; values: Record<string, (number | null)[]> }
const DATA = raw as unknown as { source: string; license: string; url: string; accessed: string; names: Record<string, string>; indicators: Record<IndKey, Series> };

export const SOURCE_LINE = 'Source: World Bank, World Development Indicators (CC BY 4.0)';
export const ISOS = Object.keys(DATA.names);
export const nameOf = (iso: string) => DATA.names[iso];
export const firstYear = (k: IndKey) => DATA.indicators[k].firstYear;
export const lastYear = (k: IndKey) => DATA.indicators[k].lastYear;
/** Value of one indicator for one country in one year, or null when the dataset has none. */
export function valueOf(k: IndKey, iso: string, year: number): number | null {
  const s = DATA.indicators[k];
  return s.values[iso]?.[year - s.firstYear] ?? null;
}
/** The yearly series from `from` to `to`, or null when any year is missing. */
export function seriesOf(k: IndKey, iso: string, from: number, to: number): number[] | null {
  const out: number[] = [];
  for (let y = from; y <= to; y++) {
    const v = valueOf(k, iso, y);
    if (v === null) return null;
    out.push(v);
  }
  return out;
}

export interface Spec {
  /** Short chart title. */
  title: string;
  /** "which had ___" wording for the highest / lowest. */
  hi: string;
  lo?: string;
  /** Noun used in the reason sentences. */
  noun: string;
  /** Growth is relative (percent) or absolute (years / points). */
  growth: 'relative' | 'absolute';
  /** Verb phrase for the growth question. */
  growVerb: string;
  /** Lowest value on the chart axis for line charts. */
  axisMin: number;
  fmt(v: number): { screen: string; spoken: string };
}

/** Round half up to d decimals. */
const fixed = (v: number, d: number) => (Math.round(Number((v * 10 ** d).toFixed(6))) / 10 ** d).toFixed(d);
const sig3 = (v: number) => fixed(v, v >= 100 ? 0 : v >= 10 ? 1 : 2);
const group = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const one = (v: number) => fixed(v, 1);

export const SPEC: Record<IndKey, Spec> = {
  pop: {
    title: 'Population', hi: 'the biggest population', lo: 'the smallest population', noun: 'population', growth: 'relative', growVerb: 'grew the most', axisMin: 0,
    fmt: (v) => {
      const [n, u, s] = v >= 1e9 ? [v / 1e9, 'B', 'billion'] : v >= 1e6 ? [v / 1e6, 'M', 'million'] : [v / 1e3, 'K', 'thousand'];
      return { screen: `${sig3(n)}${u}`, spoken: `${sig3(n)} ${s}` };
    },
  },
  life: {
    title: 'Life expectancy', hi: 'the longest life expectancy at birth', noun: 'life expectancy', growth: 'absolute', growVerb: 'gained the most years', axisMin: 40,
    fmt: (v) => ({ screen: `${one(v)} yrs`, spoken: `${one(v)} years` }),
  },
  gdp: {
    title: 'Income per person', hi: 'the highest income per person, adjusted for prices', noun: 'income per person', growth: 'relative', growVerb: 'grew the most', axisMin: 0,
    fmt: (v) => {
      const m = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2);
      const r = Math.round(v / m) * m;
      return { screen: `$${group(r)}`, spoken: `${group(r)} dollars` };
    },
  },
  co2: {
    title: 'CO2 per person', hi: 'the highest CO2 emissions per person', lo: 'the lowest CO2 emissions per person', noun: 'CO2 emissions per person', growth: 'relative', growVerb: 'grew the most', axisMin: 0,
    fmt: (v) => ({ screen: `${sig3(v)} t`, spoken: `${sig3(v)} tonnes` }),
  },
  internet: {
    title: 'People online', hi: 'the highest share of people using the internet', lo: 'the lowest share of people using the internet', noun: 'share of people online', growth: 'absolute', growVerb: 'gained the most points', axisMin: 0,
    fmt: (v) => ({ screen: `${one(v)}%`, spoken: `${one(v)} percent` }),
  },
  urban: {
    title: 'Living in cities', hi: 'the highest share of people living in cities', lo: 'the lowest share of people living in cities', noun: 'share of people living in cities', growth: 'absolute', growVerb: 'gained the most points', axisMin: 0,
    fmt: (v) => ({ screen: `${one(v)}%`, spoken: `${one(v)} percent` }),
  },
  forest: {
    title: 'Forest cover', hi: 'the largest share of land covered by forest', lo: 'the smallest share of land covered by forest', noun: 'share of land covered by forest', growth: 'absolute', growVerb: 'gained the most points', axisMin: 0,
    fmt: (v) => ({ screen: `${one(v)}%`, spoken: `${one(v)} percent` }),
  },
};

/** "1.3 times" style ratio. */
export const times = (r: number) => `${r >= 10 ? Math.round(r) : one(r)} times`;
/** Relative growth in percent: 41, or 4.5 below 10. */
export const pct = (g: number) => (Math.abs(g) >= 10 ? String(Math.round(g)) : one(g));

/** Common shape of the params of all three data families (the Board reads this). */
export interface Entry { iso: string; name: string; values: number[]; label: string }
export interface DataParams {
  variant: string;
  kind: 'rank' | 'growth' | 'cross';
  indicator: IndKey;
  title: string;
  /** First and last year of the plotted values. Bars use one value (year0 = year1). */
  year0: number;
  year1: number;
  /** 'index' means every series was divided by its first value times 100. */
  plot: 'raw' | 'index';
  axisMin: number;
  entries: Entry[];
  fact: string;
  source: string;
}
