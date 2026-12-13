import { test } from 'node:test';
import assert from 'node:assert/strict';
import { experimentScored, formatScores, nicheScores, rawOf, scoreVideos, videoScore, zScores, type MetricsFile, type Scored, type VideoRef } from './score';
import { addDays } from './score';

const TODAY = '2026-12-13';
const ref = (id: string, o: Partial<VideoRef> = {}): VideoRef => ({ id, idea: 'gears:speed', family: 'gears', niche: 'physics', date: '2026-12-01', baseline: false, experiment: 1, ...o });

test('z-scores: hand-computed population spread, zero spread gives 0', () => {
  const z = zScores([1, 2, 3, 4, 5]);
  const r = Math.SQRT2; // sd of 1..5 is sqrt(2); z(5) = 2 / sqrt(2)
  assert.ok(Math.abs(z[0] + r) < 1e-12 && Math.abs(z[2]) < 1e-12 && Math.abs(z[4] - r) < 1e-12);
  assert.deepEqual(zScores([7, 7, 7]), [0, 0, 0]);
  assert.deepEqual(zScores([]), []);
});

test('video score on a hand-computed two-video fixture', () => {
  // views 1000 vs 3000 -> z -1, +1. avg view % 40 vs 60 -> z -1, +1.
  // engagement 10/1000 = 0.01 and 30/3000 = 0.01 -> equal, z 0. subs per 1k 5 and 15/3 = 5 -> equal, z 0.
  // score = 0.4*z(views) + 0.3*z(avg) + 0.2*z(eng) + 0.1*z(subs)
  const metrics: MetricsFile = {
    a: { fetchedAt: 'x', views: 1000, likes: 10, comments: 0, averageViewPercentage: 40, subscribersGained: 5 },
    b: { fetchedAt: 'x', views: 3000, likes: 30, comments: 0, averageViewPercentage: 60, subscribersGained: 15 },
  };
  const rows = scoreVideos([ref('a'), ref('b')], metrics, TODAY);
  assert.ok(Math.abs(rows[0].score! - -0.7) < 1e-12, `a: ${rows[0].score}`);
  assert.ok(Math.abs(rows[1].score! - 0.7) < 1e-12, `b: ${rows[1].score}`);
  assert.deepEqual(rows[0].z, { views: -1, avgViewPct: -1, engagement: 0, subsPer1k: 0 });
});

test('three-video spread: z of views is sqrt(1.5) and the weighted sum matches', () => {
  const metrics: MetricsFile = {
    a: { fetchedAt: 'x', views: 1000, likes: 0, comments: 0, averageViewPercentage: 40, subscribersGained: 0 },
    b: { fetchedAt: 'x', views: 2000, likes: 0, comments: 0, averageViewPercentage: 40, subscribersGained: 0 },
    c: { fetchedAt: 'x', views: 3000, likes: 0, comments: 0, averageViewPercentage: 40, subscribersGained: 0 },
  };
  const rows = scoreVideos([ref('a'), ref('b'), ref('c')], metrics, TODAY);
  assert.ok(Math.abs(rows[0].z!.views + Math.sqrt(1.5)) < 1e-9);
  assert.ok(Math.abs(rows[2].score! - 0.4 * Math.sqrt(1.5)) < 1e-9);
  assert.ok(Math.abs(videoScore({ views: 1, avgViewPct: 1, engagement: 1, subsPer1k: 1 }) - 1) < 1e-12);
});

test('engagement and subs are 0 when a video has no views', () => {
  const raw = rawOf({ fetchedAt: 'x', views: 0, likes: 5, comments: 5, averageViewPercentage: 0, subscribersGained: 3 });
  assert.deepEqual(raw, { views: 0, avgViewPct: 0, engagement: 0, subsPer1k: 0 });
});

const m0 = { fetchedAt: 'x', views: 10, likes: 1, comments: 0, averageViewPercentage: 50, subscribersGained: 0 };

test('7-day eligibility: 6 days live is not scored, 7 days is', () => {
  const m: MetricsFile = { a: { ...m0 }, b: { ...m0 }, c: { ...m0 } };
  const rows = scoreVideos([ref('a', { date: addDays(TODAY, -6) }), ref('b', { date: addDays(TODAY, -7) }), ref('c', { date: addDays(TODAY, -2) })], m, TODAY);
  assert.equal(rows[0].eligible, false);
  assert.equal(rows[0].scored, false);
  assert.equal(rows[0].raw?.views, 10, 'raw numbers still shown before scoring');
  assert.equal(rows[1].eligible, true);
  assert.equal(rows[1].scored, true);
  assert.equal(rows[2].scored, false);
});

test('video with incomplete metrics is not scored', () => {
  const rows = scoreVideos([ref('a', { date: '2026-11-01' })], { a: { fetchedAt: 'x', views: 5 } }, TODAY);
  assert.equal(rows[0].scored, false);
  assert.equal(rows[0].score, undefined);
});

const sv = (o: Partial<Scored>): Scored => ({ ...ref('x'), live: 10, eligible: true, scored: true, ...o } as Scored);

test('format score is the mean of its scored videos; niche counts baseline', () => {
  const scored = [
    sv({ idea: 'a:x', score: 1 }),
    sv({ idea: 'a:x', score: 2 }),
    sv({ idea: 'a:x', score: 9, scored: false }),
    sv({ idea: 'b:y', score: 5 }),
    sv({ idea: 'b:y', score: 0, niche: 'data', baseline: true }),
  ];
  const f = formatScores(scored);
  assert.deepEqual(f.get('a:x'), { score: 1.5, videos: 2 });
  assert.deepEqual(f.get('b:y'), { score: 2.5, videos: 2 });
  const n = nicheScores(scored);
  assert.ok(Math.abs(n.get('physics')!.score - 8 / 3) < 1e-12);
  assert.equal(n.get('physics')!.videos, 3);
  assert.deepEqual(n.get('data'), { score: 0, videos: 1, baseline: 1 });
});

test('experimentScored returns the post numbers that are scored', () => {
  const s = experimentScored([sv({ experiment: 3 }), sv({ experiment: 4, scored: false }), sv({ experiment: undefined, baseline: true })]);
  assert.deepEqual([...s], [3]);
});
