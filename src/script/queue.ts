import type { Line } from '../core/types';
import { readJson, writeJson } from '../core/util';

export type Platform = 'youtube' | 'instagram';
const ALL: Platform[] = ['youtube', 'instagram'];
/** Platforms that are switched on, from the PLATFORMS repo variable (comma-separated). YouTube only by default. */
export const PLATFORMS: Platform[] = (process.env.PLATFORMS || 'youtube')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((s): s is Platform => (ALL as string[]).includes(s));

export interface PlatformResult {
  state: 'published' | 'private' | 'held' | 'skipped' | 'error';
  id?: string;
  url?: string;
  error?: string;
}

export interface QueueItem {
  id: string; // date-slot, e.g. 2026-11-16-1
  date: string;
  slot: 1 | 2 | 3 | 4;
  family: string;
  seed: number;
  key: string;
  /** `family:variant`, the format. Never repeated within IDEA_GAP_DAYS. */
  idea: string;
  /** Experiment post number (experiments/plan.json), if this post is part of the 50-video experiment. */
  experiment?: number;
  /** Variables of the post, recorded for analysis. */
  hook?: string;
  length?: string;
  /** Seconds added to the family's thinking time when rendering. */
  extraThink?: number;
  lines: Line[];
  title: string;
  description: string;
  tags: string[];
  wording: 'llm' | 'template';
  status: 'queued' | 'review' | 'published' | 'failed';
  platforms: Partial<Record<Platform, PlatformResult>>;
  issue?: number;
  runId?: string;
  seconds?: number;
}

/** Daily posting slots and their Monterrey times. The cron lines in .github/workflows/post.yml must match (UTC = Monterrey + 6 h). */
export const SLOTS = [1, 2, 3, 4] as const;
export const SLOT_TIMES: Record<number, string> = { 1: '08:30', 2: '12:30', 3: '17:30', 4: '21:00' };
/** Most posts from one category (physics, logic, math, chance) in a single day. */
export const MAX_PER_CATEGORY_PER_DAY = 2;
/** The same format at most once per 7 days. Seeds are never reused (src/script/plan.ts). */
export const IDEA_GAP_DAYS = 7;
export const REVIEW_POSTS = 5;

export const ideaOf = (key: string) => key.split(':').slice(0, 2).join(':');

export const loadQueue = () => readJson<QueueItem[]>('queue.json', []);
export const saveQueue = (q: QueueItem[]) => writeJson('queue.json', q);
/** Finished items, newest last. Kept forever: it is the dedup record. */
export const loadHistory = () => readJson<QueueItem[]>('history.json', []);
export const saveHistory = (h: QueueItem[]) => writeJson('history.json', h);

/** Approved posts per platform. A platform publishes automatically once it reaches REVIEW_POSTS. */
export const loadReview = () => readJson<Record<Platform, number>>('review.json', { youtube: 0, instagram: 0 });
export const saveReview = (r: Record<Platform, number>) => writeJson('review.json', r);
