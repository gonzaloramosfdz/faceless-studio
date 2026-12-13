// The places a story can happen. Each world is its own planner family (story-<id>), so a day's two posts never share a world.
// Words only: the look of each world is built in 3D in src/visuals/story3d/Worlds3D.tsx.

export interface World {
  id: string;
  /** Spoken name of the place. */
  place: string;
  /** Infinitive goal: "tried to ___". */
  goal: string;
  /** Past tense win: "until Max ___". */
  win: string;
  /** Past tense fail: "and every day, he ___". */
  fail: string;
  /** Something worth having: "saved for months to get ___". */
  prize: string;
  /** What the underdog discovers: "found ___". */
  secret: string;
  /** A trap, starting with "a": "hid ___ right in front of". */
  trap: string;
  /** A spot to point at: "pointed at ___". */
  spot: string;
  /** What is hidden there: "found ___". */
  find: string;
  /** Infinitive for a race between two players: "first to ___". */
  race: string;
  /** One-word hashtag for the description. */
  tag: string;
}

export const WORLDS: World[] = [
  {
    id: 'obby',
    race: 'reach the top of the Mega Tower',
    place: 'the Mega Tower obby',
    goal: 'reach the top of the Mega Tower',
    win: 'reached the very top',
    fail: 'fell all the way back to stage one',
    prize: 'the golden crown',
    secret: 'a hidden jump pad that skipped the hardest stage',
    trap: 'a fake platform right above a pit of spikes',
    spot: 'a crack in the wall at stage ten',
    find: 'a secret staircase made of glowing blocks',
    tag: 'obby',
  },
  {
    id: 'lava',
    race: 'cross the lava field',
    place: 'the Floor is Lava server',
    goal: 'survive the rising lava',
    win: 'landed on the last safe block just in time',
    fail: 'melted into the lava',
    prize: 'the lava champion trophy',
    secret: 'that the lava always rose slower on the left side',
    trap: 'a block that sank the moment you stood on it',
    spot: 'a glowing rock in the middle of the lava',
    find: 'a hidden fireproof suit',
    tag: 'floorislava',
  },
  {
    id: 'tycoon',
    race: 'make a million coins',
    place: 'Pizza Tycoon',
    goal: 'become the richest player on the server',
    win: 'made a million coins',
    fail: 'went completely broke',
    prize: 'the diamond restaurant',
    secret: 'a recipe that sold for ten times the normal price',
    trap: 'an upgrade button that stole all your money',
    spot: 'an old oven in the corner',
    find: 'a golden pizza worth a fortune',
    tag: 'tycoon',
  },
  {
    id: 'pets',
    race: 'hatch a legendary pet',
    place: 'Pet Island',
    goal: 'hatch a legendary pet',
    win: 'hatched a rainbow dragon',
    fail: 'hatched another common dog',
    prize: 'the rainbow dragon egg',
    secret: 'an egg machine that nobody had noticed behind the waterfall',
    trap: 'a fake golden egg that exploded into slime',
    spot: 'a tiny egg buried in the sand',
    find: 'the last cosmic egg in the game',
    tag: 'pets',
  },
  {
    id: 'school',
    race: 'get a hundred votes',
    place: 'the Maple High roleplay server',
    goal: 'win the class president election',
    win: 'won the election by a landslide',
    fail: 'got laughed at by the whole class',
    prize: 'the class president badge',
    secret: 'that nobody had ever asked the quiet kids what they wanted',
    trap: 'a bucket of green slime over the classroom door',
    spot: 'locker number thirteen',
    find: "the principal's lost golden key",
    tag: 'roleplay',
  },
  {
    id: 'escape',
    race: 'break out of the prison',
    place: 'Iron Rock Prison',
    goal: 'escape the prison',
    win: 'climbed over the last wall to freedom',
    fail: 'got caught by the guards',
    prize: 'the escape master badge',
    secret: 'that the guards changed shifts every ninety seconds',
    trap: 'a fake tunnel that led straight into the guard room',
    spot: 'a loose tile under the bed',
    find: 'a tunnel nobody had used in years',
    tag: 'prisonescape',
  },
  {
    id: 'mansion',
    race: 'find every hidden player',
    place: 'the haunted mansion',
    goal: 'win hide and seek',
    win: 'stayed hidden until the very last second',
    fail: 'got found in five seconds',
    prize: 'the hiding champion title',
    secret: 'a tiny space behind the old painting',
    trap: 'a closet that locked from the outside',
    spot: 'the old clock in the main hall',
    find: 'a secret room full of treasure',
    tag: 'hideandseek',
  },
];
