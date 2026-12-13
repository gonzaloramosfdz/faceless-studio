// Weekly analytics job: fetches YouTube metrics for every posted video (experiment and baseline), scores them,
// writes data/analytics/videos.json and data/analytics/<date>.json, and selects or swaps formats.
// Opens no issue: the weekly review is src/analytics/review.ts.
// Usage: tsx src/analytics/report.ts
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { localDate, writeJson } from '../core/util';
import { loadHistory, loadQueue } from '../script/queue';
import { EXPERIMENT_SIZE, loadPlan } from '../script/experiment';
import { loadFormatsFile, saveFormatsFile } from '../script/formats';
import { discoverIdeas } from '../script/plan';
import * as youtube from '../publish/youtube';
import { experimentScored, formatScores, nicheScores, scoreVideos, type MetricsFile, type VideoMetrics, type VideoRef } from './score';
import { decideInitial, decideSwap } from './selection';
import { chunks, loadMetrics, loadSwapLog, saveMetrics, saveSwapLog, videoRefs } from './store';

const BATCH = 50;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

/** Stats and analytics per video. A failed call is recorded on the video and the job carries on with the rest. */
export interface MetricsApi {
  stats: (ids: string[]) => Promise<Record<string, { views: number; likes: number; comments: number }>>;
  analytics: (ids: string[], start: string, end: string) => Promise<Record<string, youtube.VideoAnalytics>>;
}
const liveApi: MetricsApi = { stats: youtube.stats, analytics: youtube.analyticsBatch };

export async function collectMetrics(refs: VideoRef[], today: string, prev: MetricsFile, now: string, api: MetricsApi = liveApi): Promise<MetricsFile> {
  const out: MetricsFile = { ...prev };
  const first = refs.map((r) => r.date).sort()[0] ?? today;
  for (const batch of chunks(refs.map((r) => r.id), BATCH)) {
    let stats: Awaited<ReturnType<MetricsApi["stats"]>> | undefined;
    let statsErr: string | undefined;
    try {
      stats = await api.stats(batch);
    } catch (e) {
      statsErr = msg(e);
    }
    let analytics: Awaited<ReturnType<MetricsApi["analytics"]>> | undefined;
    let analyticsErr: string | undefined;
    try {
      analytics = await api.analytics(batch, first, today);
    } catch (e) {
      analyticsErr = msg(e);
    }
    for (const id of batch) {
      const old: VideoMetrics = out[id] ?? { fetchedAt: now };
      const s = stats?.[id];
      const a = analytics?.[id];
      const m: VideoMetrics = { ...old };
      if (s) Object.assign(m, { views: s.views, likes: s.likes, comments: s.comments });
      if (a) Object.assign(m, { averageViewPercentage: a.averageViewPercentage, averageViewDuration: a.averageViewDuration, subscribersGained: a.subscribersGained });
      if (s || a) m.fetchedAt = now;
      const errors: NonNullable<VideoMetrics['errors']> = { ...old.errors };
      setError(errors, 'stats', statsErr ?? (stats && !s ? 'not returned by videos.list' : undefined));
      setError(errors, 'analytics', analyticsErr ?? (analytics && !a ? 'not returned by Analytics API' : undefined));
      if (Object.keys(errors).length) m.errors = errors;
      else delete m.errors;
      out[id] = m;
    }
  }
  return out;
}

function setError(errors: NonNullable<VideoMetrics['errors']>, key: 'stats' | 'analytics', err?: string) {
  if (err) errors[key] = err;
  else delete errors[key];
}

export async function main() {
  const today = localDate();
  const now = new Date().toISOString();
  const history = loadHistory();
  const refs = videoRefs(history);
  const metrics = await collectMetrics(refs, today, loadMetrics(), now);
  saveMetrics(metrics);
  const scored = scoreVideos(refs, metrics, today);
  const scoredCount = scored.filter((s) => s.scored).length;
  console.log(`[analytics] ${refs.length} videos, ${scoredCount} scored, ${refs.length - scoredCount} not yet scored or missing metrics`);

  const plan = loadPlan();
  const total = plan?.total ?? EXPERIMENT_SIZE;
  const scoredExp = experimentScored(scored);
  const actions: string[] = [];
  const file = loadFormatsFile();
  if (!file) {
    const made = decideInitial({ planNs: plan?.posts.map((p) => p.n) ?? [], scoredExperiments: scoredExp, scores: formatScores(scored), today });
    if (made) {
      saveFormatsFile(made);
      actions.push(`selected ${made.formats.length} formats`);
    }
  } else {
    const log = loadSwapLog();
    const posted = new Set([...history, ...loadQueue()].map((h) => h.idea));
    const discovered = [...discoverIdeas(400, 'experiment').keys()];
    const swap = decideSwap({ file, log, today, scored, posted, discovered });
    if (swap) {
      saveFormatsFile({ selectedAt: file.selectedAt, formats: swap.formats });
      saveSwapLog([...log, swap.entry]);
      actions.push(`swap: dropped ${swap.entry.dropped.length}, added ${swap.entry.added.length}`);
    }
  }
  for (const a of actions) console.log(`[analytics] ${a}`);

  writeJson(`analytics/${today}.json`, {
    date: today,
    experiment: { scored: scoredExp.size, total },
    formatScores: [...formatScores(scored)].map(([idea, g]) => ({ idea, ...g })).sort((a, b) => b.score - a.score),
    nicheScores: Object.fromEntries(nicheScores(scored)),
    videos: scored,
    actions,
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
