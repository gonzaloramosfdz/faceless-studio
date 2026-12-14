// Plans the coming days into data/queue.json and words them (one LLM call for puzzles, template for stories).
// Usage: tsx src/cli/batch.ts [--days 7] [--start YYYY-MM-DD] [--if-empty]
// CONTENT=experiment (default): next posts of experiments/plan.json, 3 a day; once all are queued, the formats in
// data/formats.json (top 15, weighted by score), 2 a day; until that file exists, every non-story format, 2 a day.
import { families } from '../puzzles/registry';
import { arg, flag, localDate, readJson } from '../core/util';
import { CONTENT, plan, type Planned } from '../script/plan';
import { loadHistory, loadQueue, saveQueue, SLOTS, type QueueItem } from '../script/queue';
import { wordBatch, type Wording } from '../script/wording';
import { isStory, storyWording } from '../stories';
import { applyHook, loadPlan, type ExperimentPost } from '../script/experiment';
import { loadFormats } from '../script/formats';

// Dry runs plan the whole experiment (17 days at 3 a day) so any post can be test-rendered by id: post n is
// <start + floor((n-1)/3) days>-<(n-1)%3 + 1>. Nothing from a dry run is committed.
const days = Math.max(Number(arg('days', '7')), process.env.DRY === 'true' ? 17 : 0);
const queue = loadQueue().filter((q) => q.status === 'queued' || q.status === 'review');
// --if-empty: plan only when nothing is waiting (used by the daily post job so an empty queue never stops posting).
if (flag('if-empty') && queue.some((q) => q.status === 'queued')) {
  console.log(`queue has ${queue.filter((q) => q.status === 'queued').length} posts waiting; nothing to plan`);
  process.exit(0);
}
const history = loadHistory();
const past = [...history, ...queue];
const lastPlanned = [...queue.map((q) => q.date), localDate()].sort().pop()!;
const start = arg('start') ?? localDate(new Date(lastPlanned + 'T12:00:00Z'), 1);
const dates = Array.from({ length: days }, (_, i) => localDate(new Date(start + 'T12:00:00Z'), i));

type Item = Planned & { experiment?: ExperimentPost };
let items: Item[] = [];
const warnings: string[] = [];
let mode: string = CONTENT;

const exp = CONTENT === 'experiment' ? loadPlan() : undefined;
const done = new Set(past.map((p) => p.experiment).filter((n): n is number => n !== undefined));
const pending = exp?.posts.filter((p) => !done.has(p.n)) ?? [];
if (pending.length) {
  mode = 'experiment plan';
  const perDay = exp!.postsPerDay;
  pending.slice(0, perDay * days).forEach((p, i) => {
    items.push({ date: dates[Math.floor(i / perDay)], slot: SLOTS[i % perDay], family: p.family, seed: p.seed, key: p.key, idea: p.idea, experiment: p });
  });
} else {
  const formats = CONTENT === 'experiment' ? loadFormats() : undefined;
  mode = formats ? `top ${Object.keys(formats).length} formats` : CONTENT === 'experiment' ? 'all formats (waiting for scores)' : CONTENT;
  const r = plan({ dates, past, weights: CONTENT === 'experiment' ? {} : readJson<Record<string, number>>('weights.json', {}), seedBase: Date.parse(start) / 86400000, formats });
  items = r.items;
  warnings.push(...r.warnings);
}

const drafts = items.map((it) => {
  const puzzle = families[it.family].generate(it.seed);
  if (puzzle.key !== it.key) throw new Error(`${it.idea}: seed ${it.seed} now makes ${puzzle.key}, not ${it.key}`);
  return { id: `${it.date}-${it.slot}`, it, puzzle, lines: families[it.family].narrate(puzzle) };
});
const wording: Record<string, Wording> = {
  ...(drafts.some((d) => !isStory(d.it.family)) ? await wordBatch(drafts.filter((d) => !isStory(d.it.family))) : {}),
  ...Object.fromEntries(drafts.filter((d) => isStory(d.it.family)).map((d) => [d.id, storyWording(d.puzzle as any, d.lines)])),
};
const fresh: QueueItem[] = drafts.map(({ id, it }) => {
  const w = wording[id];
  const { experiment: e, ...planned } = it;
  const variables = e ? { experiment: e.n, hook: e.hook, length: e.length, extraThink: e.extraThink } : { hook: 'setup', length: 'standard' };
  return { id, ...planned, ...variables, lines: e ? applyHook(w.lines, e.hook) : w.lines, title: w.title, description: w.description, tags: w.tags, wording: w.source, status: 'queued', platforms: {} };
});
saveQueue([...queue, ...fresh]);
console.log(`planned ${fresh.length} posts for ${dates[0]} onward (${mode})`);
for (const f of fresh) console.log(`  ${f.id}  ${f.idea.padEnd(28)} ${(f.experiment ? `#${f.experiment} ${f.hook}/${f.length}` : '').padEnd(22)} ${f.wording.padEnd(8)} ${f.title}`);
for (const w of warnings) console.log(`WARNING: ${w}`);
if (process.env.GITHUB_STEP_SUMMARY && warnings.length) (await import('node:fs')).appendFileSync(process.env.GITHUB_STEP_SUMMARY, warnings.map((w) => `- ${w}`).join('\n') + '\n');
// The Sunday job (workflow "Weekly batch") opens the review issue after planning, so it shows next week's mix.
if (process.env.GITHUB_WORKFLOW === 'Weekly batch') {
  if (process.env.DRY === 'true') process.argv.push('--dry-run');
  const { main } = await import('../analytics/review');
  await main();
}
