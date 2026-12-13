// Roblox-style story shorts: original blocky characters, a narrator and character voices, one shot per sentence.
// Every story is built by code from a seed (world, arc, cast, wording choices), so the planner can dedup and re-render it.
import type { Family, Line, Puzzle } from '../core/types';
import { rng } from '../core/rng';
import { ARCS, type Beat, type Scene, type Who } from './arcs';
import { castFor, NARRATOR_VOICE, type Person } from './cast';
import { WORLDS, type World } from './worlds';

export interface StoryBeat {
  say: Who;
  text: string;
  scene: Scene;
}
export interface StoryParams {
  world: string;
  arc: string;
  hero: Person;
  rival: Person;
  friend: Person;
  beats: StoryBeat[];
  title: string;
}

const pron = (p: Person) => (p.he === 'he' ? { he: 'he', his: 'his', him: 'him' } : { he: 'she', his: 'her', him: 'her' });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function fill(text: string, w: World, c: { hero: Person; rival: Person; friend: Person }): string {
  const sets: [string, Person][] = [['', c.hero], ['r.', c.rival], ['f.', c.friend]];
  let out = text.replace(/\{H\}/g, c.hero.name).replace(/\{R\}/g, c.rival.name).replace(/\{F\}/g, c.friend.name);
  for (const [prefix, p] of sets) {
    const pr = pron(p);
    for (const k of ['he', 'his', 'him'] as const) {
      out = out.split(`{${prefix}${k}}`).join(pr[k]).split(`{${prefix}${cap(k)}}`).join(cap(pr[k]));
    }
  }
  for (const k of ['place', 'race', 'goal', 'win', 'fail', 'prize', 'secret', 'trap', 'spot', 'find'] as const) out = out.split(`{${k}}`).join(w[k]);
  if (/[{}]/.test(out)) throw new Error(`unfilled token in: ${out}`);
  // A sentence that starts with a lowercase world word ("the haunted mansion...") gets a capital.
  return out.replace(/(^|[^.][.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

/** A short stable hash so two stories with the same cast but different wording get different keys. */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36).slice(0, 5);
};

function storyFamily(w: World): Family<StoryParams> {
  const id = `story-${w.id}`;
  return {
    id,
    generate(seed: number): Puzzle<StoryParams> {
      const r = rng(seed);
      const arc = r.pick(ARCS);
      const c = castFor(r);
      const pickText = (b: Beat) => (Array.isArray(b.text) ? r.pick(b.text) : b.text);
      const beats = arc.beats.map((b) => ({ say: b.say, text: fill(pickText(b), w, c), scene: b.scene }));
      const title = fill(r.pick(arc.titles), w, c);
      const key = `${id}:${arc.id}:${c.hero.name}-${c.rival.name}-${c.friend.name}:${hash(beats.map((b) => b.text).join('|'))}`;
      return {
        family: id,
        seed,
        key,
        label: title,
        question: beats[0].text,
        answer: beats[beats.length - 2].text,
        params: { world: w.id, arc: arc.id, hero: c.hero, rival: c.rival, friend: c.friend, beats, title },
        stepCount: beats.length,
      };
    },
    narrate(p: Puzzle<StoryParams>): Line[] {
      const { beats, hero, rival, friend } = p.params;
      const voiceOf: Record<Who, string> = { N: NARRATOR_VOICE, H: hero.voice, R: rival.voice, F: friend.voice };
      return beats.map((b, i) => ({
        id: `b${i}`,
        kind: i === 0 ? 'hook' : i === beats.length - 1 ? 'final' : 'step',
        step: i,
        text: b.text,
        voice: voiceOf[b.say],
        speaker: b.say,
      }));
    },
  };
}

export const storyFamilies: Family<StoryParams>[] = WORLDS.map(storyFamily);
export const isStory = (family: string) => family.startsWith('story-');

export const STORY_DISCLOSURE =
  'Original animated story with blocky characters made by our own code. Voices are AI-generated. Not affiliated with or endorsed by Roblox Corporation.';

/** Title, description and tags for one story. No LLM needed. */
export function storyWording(p: Puzzle<StoryParams>, lines: Line[]) {
  const w = WORLDS.find((x) => x.id === p.params.world)!;
  const tags = ['roblox', 'robloxstory', 'animation', 'story', w.tag];
  return {
    lines,
    title: p.params.title.slice(0, 90),
    description: `${p.params.beats[0].text} Watch to the end.\n\nA new story every day.\n\n${STORY_DISCLOSURE}`,
    tags,
    source: 'template' as const,
  };
}
