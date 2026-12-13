import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyFamilies, storyWording } from './index';
import { ARCS } from './arcs';
import { discoverIdeas, plan } from '../script/plan';
import { IDEA_GAP_DAYS } from '../script/queue';
import { daysBetween, localDate } from '../core/util';

test('stories: 300 seeds per world build, are deterministic, fully filled and speakable', () => {
  for (const fam of storyFamilies) {
    for (let seed = 1; seed <= 300; seed++) {
      const p = fam.generate(seed);
      assert.equal(JSON.stringify(fam.generate(seed)), JSON.stringify(p), 'not deterministic');
      const lines = fam.narrate(p);
      assert.ok(lines.length >= 10 && lines.length <= 16);
      for (const l of lines) {
        assert.ok(!/[{}]/.test(l.text), `unfilled token: ${l.text}`);
        assert.ok(!/https?:|#|roblox/i.test(l.text), `not speakable or names the brand: ${l.text}`);
        assert.ok(l.voice, 'every line has a voice');
      }
      const names = [p.params.hero.name, p.params.rival.name, p.params.friend.name];
      assert.equal(new Set(names).size, 3, 'three different names');
      const w = storyWording(p, lines);
      assert.ok(w.title.length >= 15 && w.title.length <= 90, w.title);
      assert.ok(!/roblox/i.test(w.title), 'the title never uses the Roblox name');
      assert.match(w.description, /Not affiliated/);
    }
  }
});

test('stories: every arc beat shows at least one character', () => {
  for (const arc of ARCS) for (const b of arc.beats) assert.ok(b.scene.actors.length >= 1, `${arc.id}: empty shot`);
});

test('planner (stories): 8 weeks of 2 a day, two different worlds a day, no repeat, ideas rest 12 days', () => {
  const ideas = discoverIdeas(400, 'stories');
  assert.ok(ideas.size >= 24, `only ${ideas.size} story ideas`);
  const past: any[] = [];
  for (let week = 0; week < 8; week++) {
    const dates = Array.from({ length: 7 }, (_, i) => localDate(new Date('2026-12-14T12:00:00Z'), week * 7 + i));
    const { items, warnings } = plan({ dates, past, weights: {}, seedBase: 300 + week, content: 'stories' });
    assert.equal(items.length, 14);
    assert.deepEqual(warnings, []);
    for (const it of items) {
      assert.ok(it.family.startsWith('story-'));
      assert.ok(!items.some((o) => o !== it && o.date === it.date && o.family === it.family), 'same world twice in a day');
      assert.ok(!past.some((p) => p.key === it.key), 'story repeated');
      const prev = past.filter((p) => p.idea === it.idea).map((p) => p.date).sort().pop();
      if (prev) assert.ok(daysBetween(prev, it.date) >= IDEA_GAP_DAYS, `idea ${it.idea} back after ${daysBetween(prev, it.date)} days`);
      past.push(it);
    }
  }
});
