import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideInitial, decideSwap, nextSwapDate, swapDue, type SwapLogEntry } from './selection';
import { addDays, formatScores, type Scored, type VideoRef } from './score';
import type { FormatsFile } from '../script/formats';
import type { Group } from './score';

const TODAY = '2026-12-13';
const sv = (idea: string, score: number, date = '2026-12-14', videos = true): Scored =>
  ({ id: `${idea}-${date}`, idea, family: idea.split(':')[0], niche: 'physics', date, baseline: false, live: 1, eligible: true, scored: videos, score } as unknown as Scored & VideoRef);
const groups = (xs: [string, number][]): Map<string, Group> => new Map(xs.map(([i, s]) => [i, { score: s, videos: 2 }]));

test('initial selection: top 15 only, weights in [1,2], selectedAt today', () => {
  const xs: [string, number][] = Array.from({ length: 15 }, (_, i) => [`freefall:v${i}`, i + 1]);
  xs.push(['story-harbor:lost', 0.5]); // 16th of 16: out
  const f = decideInitial({ planNs: [1, 2], scoredExperiments: new Set([1, 2]), scores: groups(xs), today: TODAY })!;
  assert.equal(f.selectedAt, TODAY);
  assert.equal(f.formats.length, 15);
  assert.ok(!f.formats.some((x) => x.idea.startsWith('story-')), 'story entered without a top-15 score');
  assert.equal(f.formats[0].idea, 'freefall:v14');
  assert.equal(f.formats[0].weight, 2);
  assert.equal(f.formats[14].weight, 1);
  assert.ok(f.formats.every((x) => x.status === 'selected' && x.since === TODAY));
});

test('initial selection: a story in the top 15 enters', () => {
  const xs: [string, number][] = Array.from({ length: 15 }, (_, i) => [`freefall:v${i}`, i + 1]);
  xs.push(['story-harbor:lost', 20]);
  const f = decideInitial({ planNs: [1], scoredExperiments: new Set([1]), scores: groups(xs), today: TODAY })!;
  assert.equal(f.formats.length, 15);
  assert.equal(f.formats[0].idea, 'story-harbor:lost');
  assert.ok(!f.formats.some((x) => x.idea === 'freefall:v0'), 'lowest entry should be pushed out');
});

test('initial selection writes once and waits for every experiment post', () => {
  const scores = groups([['a:1', 1]]);
  assert.equal(decideInitial({ planNs: [1, 2], scoredExperiments: new Set([1]), scores, today: TODAY }), undefined, 'post 2 not scored');
  const existing: FormatsFile = { selectedAt: '2026-12-01', formats: [] };
  assert.equal(decideInitial({ planNs: [1], scoredExperiments: new Set([1]), existing, scores, today: TODAY }), undefined);
});

test('initial weight: best is 2, worst is 1, equal scores give 1', () => {
  const f = decideInitial({ planNs: [1], scoredExperiments: new Set([1]), scores: groups([['a:1', 10], ['a:2', 4], ['a:3', 7]]), today: TODAY })!;
  const w = Object.fromEntries(f.formats.map((x) => [x.idea, x.weight]));
  assert.deepEqual(w, { 'a:1': 2, 'a:3': 1 + 3 / 6, 'a:2': 1 });
  const same = decideInitial({ planNs: [1], scoredExperiments: new Set([1]), scores: groups([['a:1', 3], ['a:2', 3]]), today: TODAY })!;
  assert.ok(same.formats.every((x) => x.weight === 1));
});

const file: FormatsFile = {
  selectedAt: TODAY,
  formats: [
    { idea: 'p:1', score: -1, weight: 1, videos: 1, status: 'selected', since: TODAY },
    { idea: 'p:2', score: -0.5, weight: 1, videos: 2, status: 'selected', since: TODAY },
    { idea: 'p:3', score: 0, weight: 1, videos: 2, status: 'selected', since: TODAY },
    { idea: 'p:4', score: 0.5, weight: 1, videos: 2, status: 'selected', since: TODAY },
    { idea: 'p:5', score: 1, weight: 1, videos: 2, status: 'selected', since: TODAY },
    { idea: 'p:6', score: 1.5, weight: 1, videos: 2, status: 'selected', since: TODAY },
  ],
};
const scored = [
  sv('p:1', -1), // only one video: kept
  sv('p:2', -0.5), sv('p:2', -0.5, '2026-12-15'),
  sv('p:3', 0), sv('p:3', 0),
  sv('p:4', 0.5), sv('p:4', 0.5),
  sv('p:5', 1), sv('p:5', 1),
  sv('p:6', 1.5), sv('p:6', 1.5),
  sv('p:13', 0.8), sv('p:13', 0.8), // previously unselected, good score
  sv('p:12', 0.2), sv('p:12', 0.2),
];
const posted = new Set(['p:1', 'p:2', 'p:3', 'p:4', 'p:5', 'p:6', 'p:7', 'p:12', 'p:13']); // p:7 posted, never scored

test('28-day swap: bottom 3 out, 3 trials in (never posted first), log entry, weight 1.5', () => {
  assert.equal(decideSwap({ file, log: [], today: addDays(TODAY, 27), scored, posted, discovered: ['p:8', 'p:9', 'p:10', 'p:11'] }), undefined, 'day 27 is too early');
  const r = decideSwap({ file, log: [], today: addDays(TODAY, 28), scored, posted, discovered: ['story-harbor:lost', 'p:8', 'p:9', 'p:10', 'p:11'] })!;
  assert.deepEqual(r.entry.dropped.map((d) => d.idea), ['p:2', 'p:3', 'p:4']);
  assert.deepEqual(r.entry.added.map((a) => a.idea), ['p:8', 'p:9', 'p:10']);
  assert.ok(r.entry.added.every((a) => a.reason === 'never posted'));
  assert.deepEqual(r.formats.map((f) => f.idea), ['p:1', 'p:5', 'p:6', 'p:8', 'p:9', 'p:10']);
  const trial = r.formats.find((f) => f.idea === 'p:8')!;
  assert.equal(trial.status, 'trial');
  assert.equal(trial.weight, 1.5);
  assert.equal(trial.since, addDays(TODAY, 28));
  assert.equal(r.entry.date, addDays(TODAY, 28));
});

test('swap: previously unselected ideas by best score fill the gap after never-posted ones', () => {
  const r = decideSwap({ file, log: [], today: addDays(TODAY, 28), scored, posted, discovered: ['p:8'] })!;
  assert.deepEqual(r.entry.added.map((a) => a.idea), ['p:8', 'p:13', 'p:12']);
  assert.match(r.entry.added[1].reason, /^previously unselected, score 0\.80 from 2 videos$/);
  const p13 = r.formats.find((f) => f.idea === 'p:13')!;
  assert.equal(p13.status, 'trial');
  assert.equal(p13.videos, 2);
});

test('swap never adds a story format and never re-adds a dropped one', () => {
  const r = decideSwap({ file, log: [], today: addDays(TODAY, 28), scored: [...scored, sv('story-harbor:lost', 3), sv('story-harbor:lost', 3)], posted: new Set([...posted, 'story-harbor:lost']), discovered: ['story-harbor:x'] })!;
  assert.ok(!r.entry.added.some((a) => a.idea.startsWith('story-')));
  assert.ok(!r.entry.added.some((a) => ['p:2', 'p:3', 'p:4'].includes(a.idea)));
});

test('formats with fewer than 2 scored videos since they entered are kept', () => {
  // p:1 has one scored video, so it is never dropped even though it has the lowest score.
  const r = decideSwap({ file, log: [], today: addDays(TODAY, 28), scored, posted, discovered: [] })!;
  assert.ok(r.formats.some((f) => f.idea === 'p:1'));
});

test('no second swap within 28 days of the last one', () => {
  const log: SwapLogEntry[] = [{ date: addDays(TODAY, 28), dropped: [], added: [] }];
  assert.equal(nextSwapDate(file, log), addDays(TODAY, 56));
  assert.equal(decideSwap({ file, log, today: addDays(TODAY, 55), scored, posted, discovered: ['p:8'] }), undefined);
  assert.equal(swapDue(file, log, addDays(TODAY, 55)), false);
  assert.ok(decideSwap({ file, log, today: addDays(TODAY, 56), scored, posted, discovered: ['p:8'] }));
});

test('formatScores feeds the swap: current score is the mean of all scored videos', () => {
  assert.equal(formatScores(scored).get('p:2')!.score, -0.5);
});
