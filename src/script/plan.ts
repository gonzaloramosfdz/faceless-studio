// Chooses which puzzles the coming week will post. Pure code: no network, no LLM.
import { families } from '../puzzles/registry';
import { rng } from '../core/rng';
import { daysBetween } from '../core/util';
import { categoryOf } from '../core/categories';
import { IDEA_GAP_DAYS, MAX_PER_CATEGORY_PER_DAY, SLOTS, ideaOf, type QueueItem } from './queue';
import { isStory } from '../stories';

/**
 * What the channel posts (repo variable CONTENT):
 * - experiment (default): the 50-video experiment in experiments/plan.json, then the top formats in data/formats.json
 *   (src/script/experiment.ts, src/cli/batch.ts). Outside the fixed plan it draws from every non-story format.
 * - stories: Roblox-style story shorts. puzzles: every non-story family, the old rotation.
 */
export type Content = 'stories' | 'puzzles' | 'experiment';
export const CONTENT: Content = process.env.CONTENT === 'puzzles' || process.env.CONTENT === 'stories' ? process.env.CONTENT : 'experiment';
/** Posts planned per day by the rotation planner (the experiment plan itself posts 3 a day). */
export const POSTS_PER_DAY: Record<Content, number> = { stories: 2, puzzles: 2, experiment: 2 };

/** Families in the daily rotation. Others stay in the code but are not scheduled. */
export const ROTATION_EXCLUDE = new Set(['magic-square']);

export interface PlanInput {
  dates: string[]; // days to fill, one post per slot (see SLOTS)
  past: Pick<QueueItem, 'key' | 'idea' | 'date' | 'family' | 'seed'>[]; // history + still-queued items
  weights: Record<string, number>; // family -> weight from analytics, default 1
  seedBase: number;
  content?: Content;
  /** Only these formats (`family:variant`), each with a positive weight. Replaces family weights. */
  formats?: Record<string, number>;
  /** Seeds already used by any post; never used again. Defaults to the seeds in `past`. */
  usedSeeds?: Set<number>;
}
export interface Planned {
  date: string;
  slot: 1 | 2 | 3 | 4;
  family: string;
  seed: number;
  key: string;
  idea: string;
}

/** Finds every idea each family can produce by sampling seeds. */
export function discoverIdeas(sample = 400, content: Content = CONTENT): Map<string, { family: string; seeds: number[] }> {
  const ideas = new Map<string, { family: string; seeds: number[] }>();
  for (const [id, family] of Object.entries(families)) {
    if (ROTATION_EXCLUDE.has(id) || isStory(id) !== (content === 'stories')) continue;
    if (content === 'puzzles' && ['geography', 'data'].includes(categoryOf(id))) continue; // the old rotation stays puzzles only
    for (let seed = 1; seed <= sample; seed++) {
      const idea = ideaOf(family.generate(seed).key);
      if (!ideas.has(idea)) ideas.set(idea, { family: id, seeds: [] });
    }
  }
  return ideas;
}

export function plan(input: PlanInput): { items: Planned[]; warnings: string[] } {
  const r = rng(input.seedBase);
  const content = input.content ?? CONTENT;
  const ideas = discoverIdeas(400, content);
  if (input.formats) for (const idea of [...ideas.keys()]) if (!(idea in input.formats)) ideas.delete(idea);
  const usedKeys = new Set(input.past.map((p) => p.key));
  const usedSeeds = new Set(input.usedSeeds ?? input.past.map((p) => p.seed));
  const lastUsed = new Map<string, string>();
  for (const p of input.past) if (!lastUsed.has(p.idea) || lastUsed.get(p.idea)! < p.date) lastUsed.set(p.idea, p.date);
  const warnings: string[] = [];
  const items: Planned[] = [];

  for (const date of input.dates) {
    const today = new Set<string>();
    const perCategory = new Map<string, number>();
    for (const slot of SLOTS.slice(0, POSTS_PER_DAY[content])) {
      // Rest time of each idea in days; an idea never used counts as fully rested.
      const scored = [...ideas.entries()]
        // A family appears once a day and no category more than MAX_PER_CATEGORY_PER_DAY times.
        .filter(([, v]) => !today.has(v.family) && (perCategory.get(categoryOf(v.family)) ?? 0) < MAX_PER_CATEGORY_PER_DAY)
        .map(([idea, v]) => {
          const last = lastUsed.get(idea);
          const rest = last ? daysBetween(last, date) : 999;
          const weight = input.formats ? input.formats[idea] : input.weights[v.family] ?? 1;
          return { idea, family: v.family, rest, score: Math.min(rest, 60) * weight + r.next() * 6 };
        });
      let pool = scored.filter((s) => s.rest >= IDEA_GAP_DAYS);
      if (!pool.length) {
        pool = scored;
        warnings.push(`${date} slot ${slot}: every idea was used in the last ${IDEA_GAP_DAYS} days; reused the most rested one. Add new variants.`);
      }
      pool.sort((a, b) => b.score - a.score);
      // Take the best-rested idea that still has an unused instance.
      let chosen: Planned | undefined;
      for (const pick of pool) {
        const family = families[pick.family];
        for (let i = 0; i < 3000 && !chosen; i++) {
          const seed = r.int(1, 2_000_000_000);
          if (usedSeeds.has(seed)) continue;
          const p = family.generate(seed);
          if (ideaOf(p.key) === pick.idea && !usedKeys.has(p.key)) chosen = { date, slot, family: pick.family, seed, key: p.key, idea: pick.idea };
        }
        if (chosen) break;
        warnings.push(`${date} slot ${slot}: idea ${pick.idea} has no unused puzzle left. Widen its parameters.`);
        ideas.delete(pick.idea);
      }
      if (!chosen) {
        warnings.push(`${date} slot ${slot}: nothing left to schedule.`);
        continue;
      }
      usedKeys.add(chosen.key);
      usedSeeds.add(chosen.seed);
      lastUsed.set(chosen.idea, date);
      today.add(chosen.family);
      perCategory.set(categoryOf(chosen.family), (perCategory.get(categoryOf(chosen.family)) ?? 0) + 1);
      items.push(chosen);
    }
  }
  return { items, warnings };
}
