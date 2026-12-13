import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAnalyticsRows } from '../publish/youtube';
import { collectMetrics, type MetricsApi } from './report';
import type { VideoRef } from './score';

test('Analytics rows are read by column name, not position', () => {
  const data = {
    columnHeaders: [
      { name: 'subscribersGained', columnType: 'METRIC' },
      { name: 'video', columnType: 'DIMENSION' },
      { name: 'averageViewPercentage', columnType: 'METRIC' },
      { name: 'averageViewDuration', columnType: 'METRIC' },
    ],
    rows: [
      [4, 'abc', 52.5, 31.2],
      ['bad-row-without-id', 1, 2, 3],
    ],
  };
  const out = parseAnalyticsRows({ ...data, rows: [[4, 'abc', 52.5, 31.2]] });
  assert.deepEqual(out, { abc: { averageViewPercentage: 52.5, averageViewDuration: 31.2, subscribersGained: 4 } });
  assert.deepEqual(parseAnalyticsRows({}), {});
});

const refs: VideoRef[] = [
  { id: 'v1', idea: 'a:b', family: 'gears', niche: 'physics', date: '2026-12-01', baseline: true },
  { id: 'v2', idea: 'a:c', family: 'gears', niche: 'physics', date: '2026-12-02', baseline: false, experiment: 2 },
];

test('a failed stats call is recorded and the analytics still land', async () => {
  const api: MetricsApi = {
    stats: async () => {
      throw new Error('GET youtube -> 403: quota');
    },
    analytics: async () => ({ v1: { averageViewPercentage: 40, averageViewDuration: 20, subscribersGained: 2 } }),
  };
  const m = await collectMetrics(refs, '2026-12-13', {}, '2026-12-13T06:00:00Z', api);
  assert.equal(m.v1.views, undefined);
  assert.equal(m.v1.averageViewPercentage, 40);
  assert.equal(m.v1.errors?.stats, 'GET youtube -> 403: quota');
  assert.equal(m.v1.fetchedAt, '2026-12-13T06:00:00Z');
  assert.match(m.v2.errors?.analytics ?? '', /not returned/);
});

test('an analytics failure keeps earlier numbers and records the error', async () => {
  const prev = { v1: { fetchedAt: '2026-12-06T06:00:00Z', views: 100, likes: 1, comments: 0, averageViewPercentage: 30, subscribersGained: 0 } };
  const api: MetricsApi = {
    stats: async (ids) => Object.fromEntries(ids.map((id) => [id, { views: 7, likes: 0, comments: 0 }])),
    analytics: async () => {
      throw new Error('analytics down');
    },
  };
  const m = await collectMetrics(refs, '2026-12-13', prev, '2026-12-13T06:00:00Z', api);
  assert.equal(m.v1.views, 7);
  assert.equal(m.v1.averageViewPercentage, 30, 'earlier analytics kept');
  assert.equal(m.v1.errors?.analytics, 'analytics down');
  assert.equal(m.v1.errors?.stats, undefined);
});
