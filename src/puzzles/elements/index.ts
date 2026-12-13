// Elements: atomic weight, melting/boiling point and proton count, from the PubChem periodic table (vendored in data.json).
import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';
import { comma, minRelGap, type Rng } from '../common';
import data from './data.json';

export interface Element {
  z: number;
  symbol: string;
  name: string;
  weight: number;
  meltK: number | null;
  boilK: number | null;
}
export const ELEMENTS = data.elements as Element[];
export const SOURCE = 'Source: PubChem Periodic Table (NCBI)';

/** Elements with no stable isotope are left out: familiar ones only (Z up to 92, no technetium, promethium, polonium to actinium, protactinium). */
const UNSTABLE = new Set([43, 61, 84, 85, 86, 87, 88, 89, 91]);
export const FAMILIAR = ELEMENTS.filter((e) => e.z <= 92 && !UNSTABLE.has(e.z));

/** Position in the usual 18-column table. Rows 0..6 are periods 1..7; rows 7 and 8 hold the lanthanides and actinides. */
export function tablePos(z: number): { row: number; col: number } {
  if (z === 1) return { row: 0, col: 0 };
  if (z === 2) return { row: 0, col: 17 };
  const period = (lo: number, hi: number, row: number, start: number) => ({ row, col: start + (z - lo) });
  if (z <= 4) return period(3, 4, 1, 0);
  if (z <= 10) return period(5, 10, 1, 12);
  if (z <= 12) return period(11, 12, 2, 0);
  if (z <= 18) return period(13, 18, 2, 12);
  if (z <= 36) return period(19, 36, 3, 0);
  if (z <= 54) return period(37, 54, 4, 0);
  if (z <= 56) return period(55, 56, 5, 0);
  if (z <= 70) return period(57, 70, 7, 2);
  if (z <= 86) return period(71, 86, 5, 2);
  if (z <= 88) return period(87, 88, 6, 0);
  if (z <= 102) return period(89, 102, 8, 2);
  return period(103, 118, 6, 2);
}

export interface Row {
  label: string;
  symbol: string;
  z: number;
  value: number;
  text: string;
}
export interface ElementsParams {
  variant: 'heavier' | 'melts' | 'boils' | 'protons';
  /** heavier/lighter, first/last, more/fewer */
  dir: string;
  rows: Row[];
  fact: string;
  source: string;
}

const celsius = (k: number) => Math.round(k - 273.15);
const fmtC = (k: number) => `${comma(celsius(k))} °C`;
const fmtW = (w: number) => `${w} u`;
const orList = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' or $1');

function build(seed: number, r: Rng, variant: ElementsParams['variant']): Puzzle<ElementsParams> {
  const dirs = { heavier: ['heavier', 'lighter'], melts: ['first', 'last'], boils: ['first', 'last'], protons: ['more', 'fewer'] }[variant];
  const dir = r.pick(dirs);
  const val = (e: Element) => (variant === 'heavier' ? e.weight : variant === 'melts' ? e.meltK! : variant === 'boils' ? e.boilK! : e.z);
  const pool = FAMILIAR.filter((e) => (variant === 'melts' ? e.meltK !== null && e.z !== 2 : variant === 'boils' ? e.boilK !== null : true));
  let set: Element[] = [];
  for (let i = 0; i < 300; i++) {
    set = r.shuffle(pool).slice(0, 3);
    if (minRelGap(set.map(val)) >= 0.1) break;
  }
  const fmt = (e: Element) => (variant === 'heavier' ? fmtW(e.weight) : variant === 'melts' ? fmtC(e.meltK!) : variant === 'boils' ? fmtC(e.boilK!) : `${e.z} protons`);
  const rows = set.map((e) => ({ label: e.name, symbol: e.symbol, z: e.z, value: val(e), text: fmt(e) }));
  const vals = rows.map((x) => x.value);
  const wantMax = dir === 'heavier' || dir === 'last' || dir === 'more';
  const idx = vals.indexOf(wantMax ? Math.max(...vals) : Math.min(...vals));
  const w = rows[idx];
  const names = orList(set.map((e) => e.name));
  const q = {
    heavier: `Which atom is ${dir}: ${names}?`,
    melts: dir === 'first' ? `Heat all three. Which melts first: ${names}?` : `Heat all three. Which one melts last: ${names}?`,
    boils: dir === 'first' ? `Heat all three. Which boils first: ${names}?` : `Heat all three. Which one boils last: ${names}?`,
    protons: `Which atom has ${dir} protons: ${names}?`,
  }[variant];
  const label = { heavier: `Which atom is ${dir}?`, melts: `Which melts ${dir}?`, boils: `Which boils ${dir}?`, protons: `Which has ${dir} protons?` }[variant];
  const fact = {
    heavier: `${w.label} weighs ${w.text} per atom`,
    melts: `${w.label} melts at ${w.text}`,
    boils: `${w.label} boils at ${w.text}`,
    protons: `${w.label} has ${w.z} protons`,
  }[variant];
  return {
    family: 'elements', seed, key: `elements:${variant}:${dir}:${set.map((e) => e.symbol).sort().join('-')}`,
    label, question: q,
    options: set.map((e) => e.name), answerIndex: idx, answer: w.label,
    thinkSeconds: 6, stepCount: 3,
    params: { variant, dir, rows, fact, source: SOURCE },
  };
}

function generate(seed: number): Puzzle<ElementsParams> {
  const r = rng(seed);
  return build(seed, r, r.pick(['heavier', 'melts', 'boils', 'protons'] as const));
}

function narrate(p: Puzzle<ElementsParams>): Line[] {
  const q = p.params;
  const w = q.rows[p.answerIndex!];
  const others = q.rows.filter((_, i) => i !== p.answerIndex);
  const names = orList(q.rows.map((x) => x.label));
  const end = 'Data from PubChem. Follow for a new puzzle every day.';
  const L = (id: string, kind: Line['kind'], text: string, step?: number): Line => ({ id, kind, text, ...(step !== undefined ? { step } : {}) });
  const sp = (x: Row) =>
    q.variant === 'heavier' ? `${x.value} atomic mass units` : q.variant === 'protons' ? `${x.z} protons` : `${comma(celsius(x.value))} degrees Celsius`;
  const hooks: Record<string, string> = {
    heavier: `Three atoms: ${names}.`,
    melts: `Three elements: ${names}. Heat them up.`,
    boils: `Three elements: ${names}. Heat them up.`,
    protons: `Three atoms: ${names}.`,
  };
  const ask: Record<string, string> = {
    heavier: `Which atom is ${q.dir}?`,
    melts: q.dir === 'first' ? 'Which one melts first?' : 'Which one melts last?',
    boils: q.dir === 'first' ? 'Which one boils first?' : 'Which one boils last?',
    protons: `Which atom has ${q.dir} protons?`,
  };
  const why: Record<string, string> = {
    heavier: `${w.label} weighs ${sp(w)} per atom. ${others.map((x) => `${x.label} weighs ${sp(x)}`).join('. ')}.`,
    melts: `${w.label} melts at ${sp(w)}. ${others.map((x) => `${x.label} melts at ${sp(x)}`).join('. ')}.`,
    boils: `${w.label} boils at ${sp(w)}. ${others.map((x) => `${x.label} boils at ${sp(x)}`).join('. ')}.`,
    protons: `The number of protons is the atomic number. ${w.label} has ${w.z}. ${others.map((x) => `${x.label} has ${x.z}`).join('. ')}.`,
  };
  return [
    L('h1', 'hook', hooks[q.variant]),
    L('h2', 'hook', ask[q.variant]),
    { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now check the table.' },
    L('s1', 'step', `${w.label}.`, 1),
    L('s2', 'step', why[q.variant], 2),
    L('f1', 'final', `Every element has its own place in the table. ${end}`),
  ];
}

export const elements: Family<ElementsParams> = { id: 'elements', generate, narrate };
