// Pure scoring for the weekly review. No network, no files: every input is passed in.
// A video is scored once it has been live MATURE_DAYS or more. z-scores run across all scored videos
// (population standard deviation; a zero spread gives z = 0).
import { daysBetween } from '../core/util';
import type { Niche } from '../script/experiment';

export const MATURE_DAYS = 7;
export const SCORE_WEIGHTS = { views: 0.4, avgViewPct: 0.3, engagement: 0.2, subsPer1k: 0.1 } as const;

/** Per-video numbers from the APIs. Missing fields mean the call failed or has not run yet. */
export interface VideoMetrics {
  fetchedAt: string;
  views?: number;
  likes?: number;
  comments?: number;
  averageViewPercentage?: number;
  averageViewDuration?: number;
  subscribersGained?: number;
  errors?: { stats?: string; analytics?: string };
}
export type MetricsFile = Record<string, VideoMetrics>;

/** One published video with its experiment variables (baseline videos have no `experiment`). */
export interface VideoRef {
  id: string;
  idea: string; // `family:variant`
  family: string;
  niche: Niche;
  date: string; // history date
  baseline: boolean;
  experiment?: number;
  title?: string;
  hook?: string;
  length?: string;
  seconds?: number;
}

export interface Raw {
  views: number;
  avgViewPct: number;
  engagement: number; // (likes + comments) / views, 0 when views = 0
  subsPer1k: number; // subscribers gained per 1000 views, 0 when views = 0
}

export interface Scored extends VideoRef {
  metrics?: VideoMetrics;
  raw?: Raw; // present whenever the metrics are complete, scored or not
  live: number; // days since the history date
  eligible: boolean;
  scored: boolean; // eligible and complete
  z?: Raw;
  score?: number;
}

export interface Group {
  score: number;
  videos: number;
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function zScores(xs: number[]): number[] {
  if (!xs.length) return [];
  const m = mean(xs);
  const sd = Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
  return sd < 1e-12 ? xs.map(() => 0) : xs.map((x) => (x - m) / sd);
}

export function rawOf(m?: VideoMetrics): Raw | undefined {
  if (!m || m.views === undefined || m.likes === undefined || m.comments === undefined) return undefined;
  if (m.averageViewPercentage === undefined || m.subscribersGained === undefined) return undefined;
  const views = m.views;
  return {
    views,
    avgViewPct: m.averageViewPercentage,
    engagement: views ? (m.likes + m.comments) / views : 0,
    subsPer1k: views ? (m.subscribersGained / views) * 1000 : 0,
  };
}

export function videoScore(z: Raw): number {
  return SCORE_WEIGHTS.views * z.views + SCORE_WEIGHTS.avgViewPct * z.avgViewPct + SCORE_WEIGHTS.engagement * z.engagement + SCORE_WEIGHTS.subsPer1k * z.subsPer1k;
}

export function scoreVideos(refs: VideoRef[], metrics: MetricsFile, today: string): Scored[] {
  const rows: Scored[] = refs.map((r) => {
    const live = daysBetween(r.date, today);
    const m = metrics[r.id];
    const raw = rawOf(m);
    const eligible = live >= MATURE_DAYS;
    return { ...r, metrics: m, raw, live, eligible, scored: eligible && raw !== undefined };
  });
  const pool = rows.filter((r) => r.scored).map((r) => r.raw!);
  const zv = zScores(pool.map((x) => x.views));
  const za = zScores(pool.map((x) => x.avgViewPct));
  const ze = zScores(pool.map((x) => x.engagement));
  const zs = zScores(pool.map((x) => x.subsPer1k));
  let i = 0;
  for (const r of rows) {
    if (!r.scored) continue;
    r.z = { views: zv[i], avgViewPct: za[i], engagement: ze[i], subsPer1k: zs[i] };
    r.score = videoScore(r.z);
    i++;
  }
  return rows;
}

/** Mean video score per format (only scored videos count). */
export function formatScores(scored: Scored[]): Map<string, Group> {
  return groupMeans(scored, (s) => s.idea);
}

/** Mean video score per niche; baseline videos count under their niche (see Scored.baseline). */
export function nicheScores(scored: Scored[]): Map<Niche, Group & { baseline: number }> {
  const out = new Map<Niche, Group & { baseline: number }>();
  for (const [niche, g] of groupMeans(scored, (s) => s.niche)) {
    out.set(niche as Niche, { ...g, baseline: scored.filter((s) => s.scored && s.niche === niche && s.baseline).length });
  }
  return out;
}

/** Experiment post numbers (n) whose video is scored. */
export function experimentScored(scored: Scored[]): Set<number> {
  return new Set(scored.filter((s) => s.scored && s.experiment !== undefined).map((s) => s.experiment!));
}

function groupMeans<K extends string>(scored: Scored[], key: (s: Scored) => K): Map<K, Group> {
  const groups = new Map<K, number[]>();
  for (const s of scored) {
    if (!s.scored || s.score === undefined) continue;
    groups.set(key(s), [...(groups.get(key(s)) ?? []), s.score]);
  }
  return new Map([...groups].map(([k, xs]) => [k, { score: mean(xs), videos: xs.length }]));
}

export const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
