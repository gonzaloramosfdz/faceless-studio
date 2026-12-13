import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyHook, buildExperiment, DARE_LINE, nicheOf } from './experiment';
import { discoverIdeas, plan } from './plan';
import { IDEA_GAP_DAYS } from './queue';
import { daysBetween, localDate } from '../core/util';
import { families } from '../puzzles/registry';

test('experiment: 50 posts, exactly 1 story, niches even, fresh seeds and keys, 3 different niches a day, variables recorded', () => {
  const usedSeeds = new Set([1, 2, 3]);
  const e = buildExperiment({ seedBase: 7, usedSeeds, created: '2026-12-13' });
  assert.equal(e.posts.length, 50);
  assert.equal(e.posts.filter((p) => p.niche === 'story').length, 1);
  const counts = Object.entries(e.niches).filter(([n]) => n !== 'story').map(([, c]) => c).filter((c) => c > 0);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `uneven niches ${JSON.stringify(e.niches)}`);
  assert.equal(new Set(e.posts.map((p) => p.seed)).size, 50, 'seed reused');
  assert.equal(new Set(e.posts.map((p) => p.key)).size, 50, 'key reused');
  assert.ok(e.posts.every((p) => !usedSeeds.has(p.seed)), 'seed from history reused');
  e.posts.forEach((p, i) => {
    assert.equal(p.n, i + 1);
    assert.equal(families[p.family].generate(p.seed).key, p.key, 'seed does not reproduce its key');
    assert.equal(nicheOf(p.family), p.niche);
    assert.ok(p.hook && p.length && p.idea === p.key.split(':').slice(0, 2).join(':'));
  });
  for (let d = 0; d < 50; d += e.postsPerDay) {
    const day = e.posts.slice(d, d + e.postsPerDay).map((p) => p.niche);
    if (day.length === e.postsPerDay && counts.length >= e.postsPerDay) assert.equal(new Set(day).size, day.length, `posts ${d + 1}+ share a niche`);
  }
  // As many distinct formats as the quotas allow.
  for (const [niche, quota] of Object.entries(e.niches)) {
    const available = new Set([...discoverIdeas(400, niche === 'story' ? 'stories' : 'experiment').keys()].filter((i) => nicheOf(i.split(':')[0]) === niche)).size;
    const used = new Set(e.posts.filter((p) => p.niche === niche).map((p) => p.idea)).size;
    assert.equal(used, Math.min(quota, available), `${niche}: ${used} formats used of ${available}`);
  }
  assert.deepEqual(buildExperiment({ seedBase: 7, usedSeeds, created: '2026-12-13' }), e, 'not deterministic');
});

test('experiment hooks: reorder or add a challenge, never change a fact', () => {
  const lines = families['freefall'].narrate(families['freefall'].generate(3));
  assert.deepEqual(applyHook(lines, 'setup'), lines);
  const q = applyHook(lines, 'question');
  assert.equal(q[0].id, 'h2');
  assert.deepEqual([...q].sort((a, b) => a.id.localeCompare(b.id)), [...lines].sort((a, b) => a.id.localeCompare(b.id)));
  const d = applyHook(lines, 'dare');
  assert.equal(d[0].text, DARE_LINE);
  assert.deepEqual(d.slice(1), lines);
});

test('planner rule: the same format at most once per 7 days, a seed never twice (8 weeks, top formats only)', () => {
  const all = [...discoverIdeas(400, 'experiment').keys()];
  const formats = Object.fromEntries(all.slice(0, 15).map((idea, i) => [idea, 1 + i / 10]));
  const past: any[] = [{ key: 'x:y:1', idea: 'x:y', date: '2026-12-01', family: 'x', seed: 424242 }];
  const seeds = new Set<number>([424242]);
  for (let week = 0; week < 8; week++) {
    const dates = Array.from({ length: 7 }, (_, i) => localDate(new Date('2027-01-06T12:00:00Z'), week * 7 + i));
    const { items } = plan({ dates, past, weights: {}, seedBase: 900 + week, content: 'experiment', formats });
    assert.equal(items.length, 14);
    for (const it of items) {
      assert.ok(it.idea in formats, `${it.idea} is not a selected format`);
      assert.ok(!seeds.has(it.seed), `seed ${it.seed} reused`);
      seeds.add(it.seed);
      const prev = past.filter((p) => p.idea === it.idea).map((p) => p.date).sort().pop();
      if (Object.keys(formats).length >= 14 && prev) assert.ok(daysBetween(prev, it.date) >= IDEA_GAP_DAYS, `${it.idea} back after ${daysBetween(prev, it.date)} days`);
      past.push(it);
    }
  }
  assert.equal(IDEA_GAP_DAYS, 7);
});
