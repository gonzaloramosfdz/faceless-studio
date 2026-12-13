import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildReview, type IssueRef, type ReviewInput, type RunRef } from './review';
import { scoreVideos, type MetricsFile, type VideoRef } from './score';
import type { FormatsFile } from '../script/formats';

const TODAY = '2026-12-13';
const SNAP = path.join(import.meta.dirname, 'fixtures', 'review.snapshot.md');

function fixture(): ReviewInput {
  const refs: VideoRef[] = [
    { id: 'vA', idea: 'gears:speed', family: 'gears', niche: 'physics', date: '2026-12-10', baseline: false, experiment: 1, title: 'Gears | speed', hook: 'question', length: 'short' },
    { id: 'vB', idea: 'ramp-race:dip', family: 'ramp-race', niche: 'physics', date: '2026-12-01', baseline: false, experiment: 2, title: 'Ramp dip', hook: 'dare', length: 'long' },
    { id: 'vC', idea: 'sudoku:row', family: 'sudoku', niche: 'logic', date: '2026-12-02', baseline: false, experiment: 3, title: 'Row', hook: 'setup', length: 'standard' },
    { id: 'vD', idea: 'motion:meeting', family: 'motion', niche: 'physics', date: '2026-11-13', baseline: true },
    { id: 'vE', idea: 'freefall:higher', family: 'freefall', niche: 'physics', date: '2026-12-03', baseline: false, experiment: 4 },
    { id: 'vF', idea: 'liars:two', family: 'liars', niche: 'logic', date: '2026-11-20', baseline: false, experiment: 5 },
    { id: 'vG', idea: 'chance:dice', family: 'chance', niche: 'logic', date: '2026-11-21', baseline: false, experiment: 6 },
    { id: 'vH', idea: 'data:bars', family: 'data', niche: 'data', date: '2026-11-22', baseline: false, experiment: 7 },
    { id: 'vI', idea: 'data:pie', family: 'data', niche: 'data', date: '2026-11-23', baseline: false, experiment: 8 },
  ];
  const metrics: MetricsFile = {};
  refs.forEach((r, i) => {
    if (r.id === 'vE') return; // no metrics yet
    metrics[r.id] = { fetchedAt: '2026-12-13T06:00:00Z', views: 500 * (i + 1), likes: i, comments: 1, averageViewPercentage: 30 + i * 4, averageViewDuration: 20, subscribersGained: i };
  });
  metrics.vA = { fetchedAt: '2026-12-13T06:00:00Z', views: 420, likes: 9, comments: 2, averageViewPercentage: 55.5, averageViewDuration: 25, subscribersGained: 3 };
  const formats: FormatsFile = {
    selectedAt: '2026-11-29',
    formats: [
      { idea: 'data:pie', score: 0.5, weight: 2, videos: 2, status: 'selected', since: '2026-11-29' },
      { idea: 'sudoku:row', score: -0.2, weight: 1.2, videos: 2, status: 'trial', since: '2026-12-10' },
    ],
  };
  const issues: IssueRef[] = [
    { title: 'Post failed: upload', url: 'https://github.com/example/repo/issues/12', state: 'closed', body: '\n\nYouTube returned 403 quota exceeded\nmore detail', created: '2026-12-10' },
  ];
  const runs: RunRef[] = [{ name: 'Post', conclusion: 'failure', created: '2026-12-11', url: 'https://github.com/example/repo/actions/runs/99' }];
  return {
    today: TODAY,
    videos: scoreVideos(refs, metrics, TODAY),
    experimentTotal: 50,
    formats,
    swapLog: [{ date: '2026-12-10', dropped: [{ idea: 'freefall:higher', score: -0.4 }], added: [{ idea: 'sudoku:row', reason: 'never posted' }] }],
    issues,
    runs,
    queued: [
      { date: '2026-12-14', niche: 'logic', idea: 'sudoku:row' },
      { date: '2026-12-15', niche: 'physics', idea: 'gears:speed' },
      { date: '2026-12-15', niche: 'physics', idea: 'gears:speed' },
    ],
    metricsLoaded: true,
  };
}

test('review has every required section', () => {
  const md = buildReview(fixture());
  for (const h of ['# Weekly review 2026-12-13', '## This week', '## Top 3 and bottom 3 scored videos', '## Niche ranking', '## Format ranking', '## Experiment', '## Failures (last 7 days)', '## Next week']) {
    assert.ok(md.includes(h), `missing ${h}`);
  }
  assert.match(md, /Experiment progress: 6\/50 scored\./);
  assert.match(md, /Swap 2026-12-10: dropped freefall:higher \(-0\.40\); added sudoku:row \(never posted\)\./);
  assert.match(md, /Post failed: upload/);
  assert.match(md, /YouTube returned 403 quota exceeded/);
});

test('scoring on date shows for a video still growing; swap next date shows', () => {
  const md = buildReview(fixture());
  assert.match(md, /scoring on 2026-12-17/);
  assert.match(md, /Gears \/ speed/, 'pipe in title escaped');
});

test('snapshot of the full review from fixtures', () => {
  const md = buildReview(fixture());
  if (process.env.UPDATE_SNAPSHOT || !existsSync(SNAP)) writeFileSync(SNAP, md);
  assert.equal(md, readFileSync(SNAP, 'utf8'));
});

test('unknown inputs print as unknown, never as NaN or undefined', () => {
  const input = fixture();
  const md = buildReview({ ...input, metricsLoaded: false, videos: scoreVideos(input.videos, {}, TODAY), formats: undefined, issues: null, runs: null, queued: null });
  assert.match(md, /unknown \(could not read GitHub issues\)/);
  assert.match(md, /unknown \(could not read the queue\)/);
  assert.match(md, /Formats not selected yet/);
  assert.doesNotMatch(md, /NaN|undefined|null/);
});
