// File access for the analytics job: data/analytics/videos.json, data/formats-log.json and the video list from history.
import { readJson, writeJson } from '../core/util';
import { nicheOf } from '../script/experiment';
import type { QueueItem } from '../script/queue';
import type { SwapLogEntry } from './selection';
import type { MetricsFile, VideoRef } from './score';

export const loadMetrics = (): MetricsFile => readJson<MetricsFile>('analytics/videos.json', {});
export const saveMetrics = (m: MetricsFile) => writeJson('analytics/videos.json', m);
export const loadSwapLog = (): SwapLogEntry[] => readJson<SwapLogEntry[]>('formats-log.json', []);
export const saveSwapLog = (l: SwapLogEntry[]) => writeJson('formats-log.json', l);

/** Every history item with a YouTube id, experiment posts and the 22 baseline physics videos alike. */
export function videoRefs(history: QueueItem[]): VideoRef[] {
  const out: VideoRef[] = [];
  for (const h of history) {
    const id = h.platforms?.youtube?.id;
    if (!id) continue;
    const x = h as QueueItem & { experiment?: number; hook?: string; length?: string };
    out.push({
      id,
      idea: h.idea ?? 'unknown',
      family: h.family,
      niche: nicheOf(h.family),
      date: h.date,
      baseline: x.experiment === undefined,
      experiment: x.experiment,
      title: h.title,
      hook: x.hook,
      length: x.length,
      seconds: h.seconds,
    });
  }
  return out;
}

export const chunks = <T>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
