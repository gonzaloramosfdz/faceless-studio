// Weekly review issue: this week's posts with metrics, top and bottom videos, niche and format rankings, experiment
// progress, failures and next week's mix. Builds one issue (label `report`), or prints it with --dry-run.
// Usage: tsx src/analytics/review.ts [--dry-run]
// Reads only local data and read-only GitHub REST calls. Unknown values print as "unknown".
import { execFile } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { daysBetween, flag, localDate, DATA } from '../core/util';
import { openIssue } from '../publish/github';
import { loadQueue, loadHistory } from '../script/queue';
import { EXPERIMENT_SIZE, loadPlan, nicheOf } from '../script/experiment';
import { loadFormatsFile, type FormatsFile } from '../script/formats';
import { addDays, experimentScored, formatScores, nicheScores, scoreVideos, type Scored, type MetricsFile } from './score';
import { lastSwapDate, nextSwapDate, type SwapLogEntry } from './selection';
import { loadMetrics, loadSwapLog, videoRefs } from './store';

export interface IssueRef {
  title: string;
  url: string;
  state: string;
  body: string | null;
  created: string; // YYYY-MM-DD
}
export interface RunRef {
  name: string;
  conclusion: string;
  created: string;
  url: string;
}
export interface QueuedRef {
  date: string;
  niche: string;
  idea: string;
}

export interface ReviewInput {
  today: string;
  videos: Scored[];
  experimentTotal: number;
  /** Every niche in the experiment plan, so niches with no scored video still show. */
  niches?: string[];
  formats?: FormatsFile;
  swapLog: SwapLogEntry[];
  /** null = could not be read (unknown). */
  issues: IssueRef[] | null;
  runs: RunRef[] | null;
  queued: QueuedRef[] | null;
  metricsLoaded: boolean;
}

const unknown = (v: unknown, f: (x: any) => string = String) => (v === undefined || v === null || v === '' ? 'unknown' : f(v));
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
const score = (x: number) => x.toFixed(2);
const table = (head: string[], body: (string | number)[][]) =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...body.map((b) => `| ${b.join(' | ')} |`)].join('\n');
const cell = (s: string) => s.replace(/\|/g, '/').replace(/\n/g, ' ');

function scoreCell(v: Scored, today: string): string {
  if (v.scored && v.score !== undefined) return score(v.score);
  if (!v.eligible) return `scoring on ${addDays(v.date, 7)}`;
  return 'unknown';
}

export function buildReview(input: ReviewInput): string {
  const { today, videos } = input;
  const scored = videos.filter((v) => v.scored && v.score !== undefined);
  const thisWeek = videos.filter((v) => daysBetween(v.date, today) < 7);
  const expScored = experimentScored(videos).size;
  const byScore = [...scored].sort((a, b) => b.score! - a.score! || a.id.localeCompare(b.id));
  const niches = nicheScores(videos);
  const formats = formatScores(videos);
  const sections: string[] = [];

  sections.push(`# Weekly review ${today}`, '');
  sections.push(
    input.metricsLoaded
      ? `Videos posted: ${videos.length}. Scored: ${scored.length}. This week: ${thisWeek.length} post${thisWeek.length === 1 ? "" : "s"}.`
      : 'Metrics: unknown this run (no data/analytics/videos.json, or the APIs failed). Scores below show unknown.',
    '',
  );

  sections.push(
    '## This week',
    thisWeek.length
      ? table(
          ['Title', 'Format', 'Niche', 'Hook', 'Length', 'Views', 'Avg view %', 'Engagement', 'Subs', 'Score'],
          thisWeek.map((v) => [
            cell(unknown(v.title)),
            v.idea,
            v.niche,
            unknown(v.hook),
            unknown(v.length),
            unknown(v.raw?.views),
            v.raw ? `${v.raw.avgViewPct.toFixed(1)}%` : 'unknown',
            v.raw ? pct(v.raw.engagement) : 'unknown',
            unknown(v.metrics?.subscribersGained),
            scoreCell(v, today),
          ]),
        )
      : 'No posts in the last 7 days.',
    '',
  );

  sections.push('## Top 3 and bottom 3 scored videos');
  if (scored.length === 0) sections.push('No scored videos yet.');
  else if (scored.length < 6) {
    sections.push(`Only ${scored.length} scored videos, so top and bottom would overlap. Top:`, '');
    sections.push(table(['Title', 'Format', 'Score', 'Views'], byScore.slice(0, 3).map(topRow)));
  } else {
    sections.push('Top 3:', '', table(['Title', 'Format', 'Score', 'Views'], byScore.slice(0, 3).map(topRow)), '');
    sections.push('Bottom 3:', '', table(['Title', 'Format', 'Score', 'Views'], byScore.slice(-3).reverse().map(topRow)));
  }
  sections.push('');

  sections.push(
    '## Niche ranking',
    table(
      ['Niche', 'Score', 'Scored videos', 'Of which baseline'],
      [...new Set([...(input.niches ?? []), ...niches.keys()])]
        .sort((a, b) => (niches.get(b)?.score ?? -Infinity) - (niches.get(a)?.score ?? -Infinity) || a.localeCompare(b))
        .map((n) => {
          const g = niches.get(n);
          return [n, g ? score(g.score) : 'unknown', g ? g.videos : 0, g ? g.baseline : 0];
        }),
    ),
    '',
  );

  const formatRows = [...formats].map(([idea, g]) => ({ idea, ...g })).sort((a, b) => b.score - a.score || a.idea.localeCompare(b.idea));
  const status = (idea: string) => {
    const f = input.formats?.formats.find((x) => x.idea === idea);
    return f ? f.status : input.formats ? 'not selected' : 'not selected yet';
  };
  sections.push(
    '## Format ranking',
    formatRows.length ? table(['Format', 'Score', 'Scored videos', 'Status'], formatRows.map((r) => [r.idea, score(r.score), r.videos, status(r.idea)])) : 'unknown: no scored videos yet.',
    '',
  );

  sections.push('## Experiment');
  sections.push(`Experiment progress: ${expScored}/${input.experimentTotal} scored.`);
  if (!input.formats) {
    sections.push(`Formats not selected yet. Selection runs once all ${input.experimentTotal} experiment posts are scored.`);
  } else {
    const f = input.formats;
    const trials = f.formats.filter((x) => x.status === 'trial').length;
    sections.push(`Formats selected ${f.selectedAt}: ${f.formats.length} in the list (${trials} on trial).`);
    const swaps = input.swapLog.filter((e) => daysBetween(e.date, today) < 7);
    if (swaps.length) {
      for (const e of swaps) {
        sections.push(
          `Swap ${e.date}: dropped ${e.dropped.map((d) => `${d.idea} (${score(d.score)})`).join(', ') || 'none'}; added ${e.added.map((a) => `${a.idea} (${a.reason})`).join(', ') || 'none'}.`,
        );
      }
    } else {
      sections.push(`No swap this week, next on ${nextSwapDate(f, input.swapLog)}.`);
    }
    sections.push(`Last swap check: ${lastSwapDate(f, input.swapLog)}.`);
  }
  sections.push('');

  sections.push('## Failures (last 7 days)');
  sections.push('Issues labelled `failure` or `paused`:');
  if (input.issues === null) sections.push('unknown (could not read GitHub issues).');
  else if (!input.issues.length) sections.push('None.');
  else
    for (const i of input.issues) sections.push(`- [${cell(i.title)}](${i.url}) (${i.state}, ${i.created}): ${cell(firstCause(i.body))}`);
  sections.push('', 'Failed workflow runs:');
  if (input.runs === null) sections.push('unknown (could not read workflow runs).');
  else if (!input.runs.length) sections.push('None.');
  else for (const r of input.runs) sections.push(`- ${cell(r.name)} (${r.conclusion}, ${r.created}): [run](${r.url}), cause: unknown, check the run log.`);
  sections.push('');

  sections.push('## Next week');
  if (input.queued === null) sections.push('unknown (could not read the queue).');
  else if (!input.queued.length) sections.push('No posts queued for the next 7 days.');
  else {
    sections.push(`${input.queued.length} posts queued for the next 7 days.`, '');
    sections.push('By niche:', '', table(['Niche', 'Posts'], countBy(input.queued, (q) => q.niche)), '');
    sections.push('By format:', '', table(['Format', 'Posts'], countBy(input.queued, (q) => q.idea)));
  }
  return sections.join('\n') + '\n';
}

const topRow = (v: Scored) => [cell(unknown(v.title)), v.idea, score(v.score!), unknown(v.raw?.views)];

function firstCause(body: string | null): string {
  const line = (body ?? '').split('\n').map((l) => l.trim()).find((l) => l.length > 0);
  return line ? line.slice(0, 160) : 'unknown';
}

function countBy<T>(xs: T[], key: (x: T) => string): (string | number)[][] {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => [k, n]);
}

// ---- CLI: reads local data and GitHub REST (read-only), then prints or opens the issue ----

const run = promisify(execFile);
/** GitHub REST through the gh CLI. Returns undefined on any failure; never prints gh's output. */
async function ghApi<T>(apiPath: string): Promise<T | undefined> {
  try {
    const { stdout } = await run('gh', ['api', apiPath], { maxBuffer: 16 * 1024 * 1024 });
    return JSON.parse(stdout) as T;
  } catch {
    return undefined;
  }
}

async function readFailures(today: string): Promise<{ issues: IssueRef[] | null; runs: RunRef[] | null }> {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) return { issues: null, runs: null };
  const since = addDays(today, -7);
  const issueRows: IssueRef[] = [];
  let issuesOk = true;
  for (const label of ['failure', 'paused']) {
    const rows = await ghApi<any[]>(`repos/${repo}/issues?state=all&labels=${label}&since=${since}T00:00:00Z&per_page=100`);
    if (!rows) {
      issuesOk = false;
      continue;
    }
    for (const r of rows) {
      if (r.pull_request || daysBetween(String(r.created_at).slice(0, 10), today) > 7) continue;
      if (issueRows.some((x) => x.url === r.html_url)) continue;
      issueRows.push({ title: String(r.title), url: String(r.html_url), state: String(r.state), body: r.body ?? null, created: String(r.created_at).slice(0, 10) });
    }
  }
  const runsRes = await ghApi<{ workflow_runs?: any[] }>(`repos/${repo}/actions/runs?status=failure&created=${encodeURIComponent('>=' + since)}&per_page=50`);
  const runs: RunRef[] | null = runsRes?.workflow_runs
    ? runsRes.workflow_runs.map((r) => ({ name: String(r.name), conclusion: String(r.conclusion ?? 'failure'), created: String(r.created_at).slice(0, 10), url: String(r.html_url) }))
    : null;
  return { issues: issuesOk ? issueRows : null, runs };
}

export async function main() {
  const dry = flag('dry-run');
  const today = localDate();
  const plan = loadPlan();
  const metrics: MetricsFile = loadMetrics();
  const refs = videoRefs(loadHistory());
  const videos = scoreVideos(refs, metrics, today);
  const failures = await readFailures(today);
  const queue = loadQueue();
  const queued: QueuedRef[] = queue
    .filter((q) => q.status === 'queued' && daysBetween(today, q.date) > 0 && daysBetween(today, q.date) <= 7)
    .map((q) => ({ date: q.date, niche: nicheOf(q.family), idea: q.idea ?? 'unknown' }));
  const md = buildReview({
    today,
    videos,
    experimentTotal: plan?.total ?? EXPERIMENT_SIZE,
    niches: Object.keys(plan?.niches ?? {}),
    formats: loadFormatsFile(),
    swapLog: loadSwapLog(),
    issues: failures.issues,
    runs: failures.runs,
    queued,
    metricsLoaded: Object.keys(metrics).length > 0,
  });
  if (dry) {
    process.stdout.write(md);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
    return;
  }
  writeFileSync(path.join(DATA, 'analytics', `${today}.md`), md);
  await openIssue(`Weekly review ${today}`, md, ['report']);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
