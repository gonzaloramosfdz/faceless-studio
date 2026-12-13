// Pure format selection and 28-day swaps. Inputs are passed in; the caller writes data/formats.json and data/formats-log.json.
import { daysBetween } from '../core/util';
import { categoryOf } from '../core/categories';
import { FORMATS_SIZE, type FormatsFile, type SelectedFormat } from '../script/formats';
import { addDays, formatScores, type Group, type Scored } from './score';

export const SWAP_DAYS = 28;
export const SWAP_OUT = 3;
export const SWAP_IN = 3;
export const TRIAL_WEIGHT = 1.5;
/** A format needs this many scored videos since it entered before it can be dropped. */
export const MIN_VIDEOS_TO_DROP = 2;

export interface SwapLogEntry {
  date: string;
  dropped: { idea: string; score: number }[];
  added: { idea: string; reason: string }[];
}

const isStory = (idea: string) => categoryOf(idea) === 'story';
const byScoreDesc = (a: { idea: string; score: number }, b: { idea: string; score: number }) => b.score - a.score || a.idea.localeCompare(b.idea);

/** Written once: when every experiment post is scored and no formats file exists yet. Top FORMATS_SIZE by format score. */
export function decideInitial(input: { planNs: number[]; scoredExperiments: Set<number>; existing?: FormatsFile; scores: Map<string, Group>; today: string }): FormatsFile | undefined {
  if (input.existing) return undefined;
  if (!input.planNs.length || !input.planNs.every((n) => input.scoredExperiments.has(n))) return undefined;
  const ranked = [...input.scores].map(([idea, g]) => ({ idea, ...g })).sort(byScoreDesc).slice(0, FORMATS_SIZE);
  if (!ranked.length) return undefined;
  const hi = ranked[0].score;
  const lo = ranked[ranked.length - 1].score;
  return {
    selectedAt: input.today,
    formats: ranked.map((r) => ({
      idea: r.idea,
      score: r.score,
      weight: 1 + (r.score - lo) / (hi - lo || 1),
      videos: r.videos,
      status: 'selected' as const,
      since: input.today,
    })),
  };
}

export const lastSwapDate = (file: FormatsFile, log: SwapLogEntry[]) => [file.selectedAt, ...log.map((e) => e.date)].sort().at(-1)!;
export const nextSwapDate = (file: FormatsFile, log: SwapLogEntry[]) => addDays(lastSwapDate(file, log), SWAP_DAYS);
export const swapDue = (file: FormatsFile, log: SwapLogEntry[], today: string) => daysBetween(lastSwapDate(file, log), today) >= SWAP_DAYS;

/**
 * The 28-day swap. Drops the SWAP_OUT lowest formats by current score (only formats with MIN_VIDEOS_TO_DROP
 * scored videos since they entered), then adds trials: never-posted ideas first, then previously unselected
 * ideas by best score. Story formats are never added. Returns undefined when no swap is due.
 */
export function decideSwap(input: { file: FormatsFile; log: SwapLogEntry[]; today: string; scored: Scored[]; posted: Set<string>; discovered: string[] }): { formats: SelectedFormat[]; entry: SwapLogEntry } | undefined {
  const { file, log, today, scored, posted, discovered } = input;
  if (!swapDue(file, log, today)) return undefined;
  const scores = formatScores(scored);
  const scoredSince = (f: SelectedFormat) => scored.filter((s) => s.scored && s.idea === f.idea && s.date >= f.since).length;

  const dropped = file.formats
    .filter((f) => scoredSince(f) >= MIN_VIDEOS_TO_DROP)
    .map((f) => ({ f, score: scores.get(f.idea)?.score ?? 0 }))
    .sort((a, b) => a.score - b.score || a.f.idea.localeCompare(b.f.idea))
    .slice(0, SWAP_OUT);
  const dropIdeas = new Set(dropped.map((d) => d.f.idea));
  const kept = file.formats.filter((f) => !dropIdeas.has(f.idea));
  const taken = new Set(file.formats.map((f) => f.idea));

  const adds: { idea: string; reason: string }[] = [];
  for (const idea of discovered) {
    if (adds.length >= SWAP_IN) break;
    if (isStory(idea) || posted.has(idea) || taken.has(idea)) continue;
    adds.push({ idea, reason: 'never posted' });
  }
  const previous = [...scores].map(([idea, g]) => ({ idea, ...g })).filter((g) => !isStory(g.idea) && !taken.has(g.idea)).sort(byScoreDesc);
  for (const g of previous) {
    if (adds.length >= SWAP_IN) break;
    adds.push({ idea: g.idea, reason: `previously unselected, score ${g.score.toFixed(2)} from ${g.videos} videos` });
  }

  const trials: SelectedFormat[] = adds.map((a) => {
    const g = scores.get(a.idea);
    return { idea: a.idea, score: g?.score ?? 0, weight: TRIAL_WEIGHT, videos: g?.videos ?? 0, status: 'trial', since: today };
  });
  return {
    formats: [...kept, ...trials],
    entry: { date: today, dropped: dropped.map((d) => ({ idea: d.f.idea, score: d.score })), added: adds },
  };
}
