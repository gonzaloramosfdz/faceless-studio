// Puzzle categories. Each has its own look (background and badge colour) so the feed does not read as one template,
// and the planner uses them to keep a day's posts varied.
export type Category = 'physics' | 'logic' | 'math' | 'chance' | 'geography' | 'data' | 'story';

export const CATEGORY_OF: Record<string, Category> = {
  freefall: 'physics',
  seesaw: 'physics',
  gears: 'physics',
  projectile: 'physics',
  collision: 'physics',
  'ramp-race': 'physics',
  pendulum: 'physics',
  motion: 'physics',
  'magic-square': 'math',
  liars: 'logic',
  moves: 'logic',
  'make-number': 'math',
  equations: 'math',
  patterns: 'math',
  sequence: 'math',
  'mental-math': 'math',
  'time-puzzle': 'math',
  chance: 'chance',
  'data-rank': 'data',
  'data-growth': 'data',
  'data-cross': 'data',
  'geo-size': 'geography',
  'geo-length': 'geography',
  'geo-borders': 'geography',
  illusion: 'logic',
  'count-shapes': 'math',
  matchsticks: 'logic',
  space: 'math',
  elements: 'math',
  'money-math': 'math',
  maze: 'logic',
  'cube-net': 'logic',
  'spot-diff': 'logic',
  'sort-race': 'logic',
  galton: 'chance',
  jugs: 'logic',
  chess: 'logic',
  codebreak: 'logic',
  unscramble: 'logic',
};

export const categoryOf = (family: string): Category => (family.startsWith('story-') ? 'story' : CATEGORY_OF[family] ?? 'physics');

export const LOOK: Record<Category, { bg: string; bg2: string; dot: string; badge: string }> = {
  physics: { bg: '#0b1020', bg2: '#141c38', dot: '#33407a', badge: '#ffd23f' },
  logic: { bg: '#06191a', bg2: '#0d3033', dot: '#27665f', badge: '#5eead4' },
  math: { bg: '#130a24', bg2: '#2a1550', dot: '#4b2f85', badge: '#c4b5fd' },
  chance: { bg: '#1d0c0c', bg2: '#3d1616', dot: '#7a2e2e', badge: '#fb923c' },
  geography: { bg: '#05162a', bg2: '#0b2d4f', dot: '#1f5a85', badge: '#7dd3fc' },
  data: { bg: '#0f1a0c', bg2: '#1f3517', dot: '#3f6b2e', badge: '#a3e635' },
  story: { bg: '#0b1020', bg2: '#141c38', dot: '#33407a', badge: '#ffd60a' },
};

export const lookOf = (family: string) => LOOK[categoryOf(family)];
