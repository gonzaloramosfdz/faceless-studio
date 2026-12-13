// The 50-video experiment: which niche and format (idea key `family:variant`) works best.
// experiments/plan.json fixes the order and every variable of each post. Pure code: no network, no LLM.
import path from 'node:path';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import type { Line } from '../core/types';
import { rng } from '../core/rng';
import { CATEGORY_OF, categoryOf } from '../core/categories';
import { families } from '../puzzles/registry';
import { isStory } from '../stories';
import { ideaOf } from './queue';
import { ROTATION_EXCLUDE } from './plan';

/**
 * A niche is a kind of video with its own look and animation. Most families are a niche of their own;
 * physics, data comparisons, geography and stories group several families.
 */
export type Niche = string;
/** How the video opens. setup: setup then question (the family template). question: question first. dare: a one-line challenge first. */
export type Hook = 'setup' | 'question' | 'dare';
/** Thinking-timer length relative to the family's own (short 0.5x, at least 3 s; long 1.5x). Changes the video length by a few seconds. */
export type Length = 'short' | 'standard' | 'long';

export const HOOKS: Hook[] = ['setup', 'question', 'dare'];
export const LENGTHS: Length[] = ['short', 'standard', 'long'];
const THINK: Record<Length, number> = { short: 0.5, standard: 1, long: 1.5 };
export const thinkFor = (base: number, length: Length) => Math.max(3, Math.round(base * THINK[length]));
export const DARE_LINE = "Bet you can't get this one.";

export function nicheOf(family: string): Niche {
  if (family.startsWith('story-')) return 'story';
  if (family.startsWith('data-')) return 'data';
  if (family.startsWith('geo')) return 'geography';
  if (categoryOf(family) === 'physics' && CATEGORY_OF[family] === 'physics') return 'physics';
  return family;
}

export interface ExperimentPost {
  n: number; // 1..50, posting order
  niche: Niche;
  family: string;
  idea: string; // the format
  variant: string;
  seed: number;
  key: string;
  hook: Hook;
  length: Length;
  /** Thinking time in seconds before the answer (puzzles); 0 for stories. */
  thinkSeconds: number;
  /** Seconds added to the family's own thinking time when rendering. */
  extraThink: number;
}
export interface ExperimentPlan {
  created: string;
  total: number;
  postsPerDay: number;
  /** Posts per niche. */
  niches: Record<Niche, number>;
  posts: ExperimentPost[];
}

export const PLAN_FILE = path.resolve(import.meta.dirname, '../../experiments/plan.json');
export const EXPERIMENT_SIZE = 50;
export const EXPERIMENT_POSTS_PER_DAY = 3;

export const loadPlan = (): ExperimentPlan | undefined => (existsSync(PLAN_FILE) ? JSON.parse(readFileSync(PLAN_FILE, 'utf8')) : undefined);
export const savePlan = (p: ExperimentPlan) => {
  mkdirSync(path.dirname(PLAN_FILE), { recursive: true });
  writeFileSync(PLAN_FILE, JSON.stringify(p, null, 1) + '\n');
};

/** Applies a post's hook and length to its narration. Facts are untouched: lines are only reordered or a challenge is added. */
export function applyHook(lines: Line[], hook: Hook): Line[] {
  if (hook === 'setup') return lines;
  const hooks = lines.filter((l) => l.kind === 'hook');
  const rest = lines.filter((l) => l.kind !== 'hook');
  if (hook === 'question') return hooks.length >= 2 ? [hooks[hooks.length - 1], ...hooks.slice(0, -1), ...rest] : lines;
  return [{ id: 'h0', kind: 'hook', text: DARE_LINE }, ...lines];
}

/** Every format each niche can produce, found by sampling seeds. Stories: one world-arc idea each. */
export function formatsByNiche(sample = 400): Map<Niche, Map<string, { family: string; seeds: number[] }>> {
  const out = new Map<Niche, Map<string, { family: string; seeds: number[] }>>();
  for (const [id, family] of Object.entries(families)) {
    if (ROTATION_EXCLUDE.has(id)) continue;
    const niche = nicheOf(id);
    if (!out.has(niche)) out.set(niche, new Map());
    const ideas = out.get(niche)!;
    for (let seed = 1; seed <= sample; seed++) {
      const idea = ideaOf(family.generate(seed).key);
      if (!ideas.has(idea)) ideas.set(idea, { family: id, seeds: [] });
      ideas.get(idea)!.seeds.push(seed);
    }
  }
  return out;
}

/**
 * Builds the experiment: every niche gets the same number of posts (2 when there are 25 niches), the story niche
 * exactly one; posts left over go to niches drawn by the seed. Within a niche, formats are used round-robin so each
 * post is a different format. Hook and length cycle over the whole posting order so every combination appears about
 * equally. Niches rotate so one day's posts come from different niches; the story is post 5 so it is measured early.
 */
export function buildExperiment(opts: { seedBase: number; usedSeeds?: Set<number>; usedKeys?: Set<string>; created: string; total?: number }): ExperimentPlan {
  const total = opts.total ?? EXPERIMENT_SIZE;
  const r = rng(opts.seedBase);
  const shuffle = <T>(xs: T[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  };
  const byNiche = formatsByNiche();
  if (!byNiche.get('story')?.size) throw new Error('no story family registered');
  const niches = shuffle([...byNiche.keys()].filter((n) => n !== 'story').sort());
  const rest = total - 1;
  const quota: Record<Niche, number> = { story: 1 };
  const extra = new Set(shuffle([...niches]).slice(0, rest % niches.length));
  for (const n of niches) quota[n] = Math.floor(rest / niches.length) + (extra.has(n) ? 1 : 0);

  const usedSeeds = new Set(opts.usedSeeds ?? []);
  const usedKeys = new Set(opts.usedKeys ?? []);
  const pickSeed = (family: string, idea: string): { seed: number; key: string } => {
    for (let i = 0; i < 5000; i++) {
      const seed = r.int(1, 2_000_000_000);
      if (usedSeeds.has(seed)) continue;
      const p = families[family].generate(seed);
      if (ideaOf(p.key) === idea && !usedKeys.has(p.key)) {
        usedSeeds.add(seed);
        usedKeys.add(p.key);
        return { seed, key: p.key };
      }
    }
    throw new Error(`no fresh seed for ${idea}`);
  };

  // Formats per niche, shuffled; families inside a niche alternate so a grouped niche shows different families.
  const queueOf = (niche: Niche) => {
    const ideas = shuffle([...byNiche.get(niche)!.entries()].sort(([a], [b]) => a.localeCompare(b)));
    const byFamily = new Map<string, [string, { family: string }][]>();
    for (const e of ideas) byFamily.set(e[1].family, [...(byFamily.get(e[1].family) ?? []), e]);
    const lists = [...byFamily.values()];
    const out: [string, { family: string }][] = [];
    for (let i = 0; out.length < ideas.length; i++) for (const l of lists) if (l[i]) out.push(l[i]);
    return out;
  };
  const picks = new Map<Niche, [string, { family: string }][]>();
  for (const n of [...niches, 'story']) {
    const q = queueOf(n);
    picks.set(n, Array.from({ length: quota[n] }, (_, k) => q[k % q.length]));
  }

  // Posting order: rotate through the niches; the story goes in as post 5.
  const ordered: { niche: Niche; idea: string; family: string }[] = [];
  const rounds = Math.max(...niches.map((n) => quota[n]));
  for (let round = 0; round < rounds; round++)
    for (const n of niches) {
      const pick = picks.get(n)![round];
      if (pick) ordered.push({ niche: n, idea: pick[0], family: pick[1].family });
    }
  const s = picks.get('story')![0];
  ordered.splice(Math.min(4, ordered.length), 0, { niche: 'story', idea: s[0], family: s[1].family });

  let k = 0;
  const posts: ExperimentPost[] = ordered.map((o, i) => {
    const { seed, key } = pickSeed(o.family, o.idea);
    const story = isStory(o.family);
    const hook: Hook = story ? 'setup' : HOOKS[k % 3];
    const length: Length = story ? 'standard' : LENGTHS[Math.floor(k / 3) % 3];
    if (!story) k++;
    const base = story ? 0 : families[o.family].generate(seed).thinkSeconds ?? 6;
    const thinkSeconds = story ? 0 : thinkFor(base, length);
    return { n: i + 1, niche: o.niche, family: o.family, idea: o.idea, variant: o.idea.split(':')[1], seed, key, hook, length, thinkSeconds, extraThink: story ? 0 : thinkSeconds - base };
  });
  return { created: opts.created, total, postsPerDay: EXPERIMENT_POSTS_PER_DAY, niches: quota, posts };
}
