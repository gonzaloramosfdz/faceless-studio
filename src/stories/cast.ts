// Original blocky characters. No Roblox assets, faces or logos: shapes and colours are drawn by our own code.
import type { rng as Rng } from '../core/rng';

export type Hat = 'none' | 'cap' | 'spiky' | 'beanie' | 'tophat' | 'headphones' | 'bob' | 'bun' | 'horns';
export interface Look {
  skin: string;
  shirt: string;
  pants: string;
  hat: Hat;
  hatColor: string;
}
export interface Person {
  name: string;
  /** Pronouns for narration. */
  he: 'he' | 'she';
  /** Kokoro voice id used for this character's spoken lines. */
  voice: string;
  look: Look;
}

// Includes the bright toy yellow that blocky game avatars are known for.
const SKIN = ['#f5cd30', '#f2c7a0', '#e0ac82', '#c68a5d', '#8d5a3b', '#f5cd30', '#b07650'];
// Clearly different shirt colours (no two greens or two blues), so a cast never looks alike.
const SHIRT = ['#e63946', '#3a86ff', '#ff9f1c', '#8338ec', '#06d6a0', '#ff5dc8', '#f1f1f1', '#8d99ae'];
const PANTS = ['#1d3557', '#264653', '#3d405b', '#2b2d42', '#5c4033', '#22223b', '#0b3954'];
const HATC = ['#ffbe0b', '#fb5607', '#ff006e', '#3a86ff', '#111111', '#7b2cbf', '#2ec4b6', '#e9ecef'];

const BOYS = ['Max', 'Leo', 'Toby', 'Sam', 'Jake', 'Noah', 'Eli', 'Ben', 'Kai', 'Ryan', 'Owen', 'Finn'];
const GIRLS = ['Mia', 'Lily', 'Zoe', 'Emma', 'Ava', 'Nora', 'Ruby', 'Ella', 'Chloe', 'Ivy', 'Luna', 'Sofia'];
const BOY_VOICES = ['am_puck', 'am_eric', 'am_liam', 'am_adam', 'am_echo'];
const GIRL_VOICES = ['af_bella', 'af_nicole', 'af_sky', 'af_nova', 'af_sarah', 'af_jessica'];
const RIVAL_BOYS = ['Brad', 'Chad', 'Rex', 'Damon', 'Vince', 'Tyler'];
const RIVAL_GIRLS = ['Tiffany', 'Vanessa', 'Brooke', 'Kendra', 'Paige'];

export const NARRATOR_VOICE = 'am_michael';

type R = ReturnType<typeof Rng>;

function person(r: R, names: string[], he: 'he' | 'she', voices: string[], hats: Hat[], taken: Set<string>): Person {
  let name = r.pick(names);
  while (taken.has(name)) name = r.pick(names);
  taken.add(name);
  const voice = r.pick(voices.filter((v) => !taken.has(v)));
  taken.add(voice);
  // Every character in a story wears a different shirt, so viewers can tell them apart.
  const shirt = r.pick(SHIRT.filter((c) => !taken.has(c)));
  taken.add(shirt);
  // Hats and hat colours differ too where the pools allow it.
  const hatPool = hats.filter((h) => h === 'none' || !taken.has(`hat:${h}`));
  const hat = r.pick(hatPool.length ? hatPool : hats);
  taken.add(`hat:${hat}`);
  const hatColor = r.pick(HATC.filter((c) => !taken.has(`hatc:${c}`)));
  taken.add(`hatc:${hatColor}`);
  return { name, he, voice, look: { skin: r.pick(SKIN), shirt, pants: r.pick(PANTS), hat, hatColor } };
}

/** Hero, rival and friend for one story, all different names and voices. */
export function castFor(r: R): { hero: Person; rival: Person; friend: Person } {
  const taken = new Set<string>();
  const g = () => (r.next() < 0.5 ? 'he' : 'she');
  const make = (role: 'hero' | 'rival' | 'friend') => {
    const he = g();
    const names = role === 'rival' ? (he === 'he' ? RIVAL_BOYS : RIVAL_GIRLS) : he === 'he' ? BOYS : GIRLS;
    const hats: Hat[] = he === 'he' ? ['none', 'cap', 'spiky', 'beanie', 'headphones'] : ['bob', 'bun', 'beanie', 'headphones', 'cap'];
    return person(r, names, he, he === 'he' ? BOY_VOICES : GIRL_VOICES, role === 'rival' ? [...hats, 'tophat', 'horns'] : hats, taken);
  };
  return { hero: make('hero'), rival: make('rival'), friend: make('friend') };
}
