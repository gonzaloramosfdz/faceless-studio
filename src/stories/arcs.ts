// Story arcs. Each arc is a list of beats; every beat is one spoken sentence and one camera shot.
// Text tokens: {H} {R} {F} names; {he} {his} {him} {He} {His} for the hero, {r.he}... for the rival, {f.he}... for the friend;
// {place} {goal} {win} {fail} {prize} {secret} {trap} {spot} {find} from the world.
// A string array means "pick one", so the same arc never reads exactly the same way twice.

export type Who = 'N' | 'H' | 'R' | 'F';
export type Action = 'idle' | 'walk' | 'run' | 'jump' | 'cheer' | 'sad' | 'fall' | 'point' | 'shock' | 'angry' | 'dance' | 'sneak' | 'think' | 'laugh';
export type Face = 'happy' | 'sad' | 'angry' | 'shock' | 'smug' | 'neutral';
export type Effect = 'confetti' | 'coins' | 'fail' | 'flash' | 'shake' | 'sparkle' | 'rain' | 'crowd' | 'go' | 'lavaRise' | 'gift';

export interface Actor {
  who: 'H' | 'R' | 'F';
  /** Position across the screen, 0 = left edge, 1 = right edge. */
  x: number;
  action?: Action;
  face?: Face;
  /** 1 faces right, -1 faces left. Default: face the screen centre. */
  dir?: 1 | -1;
  /** Walk or run from x to this position during the shot. */
  toX?: number;
  crown?: boolean;
  /** Drawn as a dark silhouette (the mysterious stranger). */
  shadow?: boolean;
}
export interface Scene {
  actors: Actor[];
  night?: boolean;
  fx?: Effect[];
  /** Big word shown in the middle of the shot, e.g. "+1,000,000". */
  pop?: string;
}
export interface Beat {
  say: Who;
  text: string | string[];
  scene: Scene;
}
export interface Arc {
  id: string;
  /** Title options. Same tokens as the text. */
  titles: string[];
  beats: Beat[];
}

const A = (who: Actor['who'], x: number, action: Action = 'idle', more: Partial<Actor> = {}): Actor => ({ who, x, action, ...more });

export const ARCS: Arc[] = [
  {
    id: 'underdog',
    titles: ['Everyone laughed at {H} in {place}', 'Nobody believed {H} could {goal}', '{H} was the worst player in {place}... until this'],
    beats: [
      { say: 'N', text: ['This is {H}. {H} was the worst player in {place}.', 'Meet {H}, the player everyone in {place} made fun of.'], scene: { actors: [A('H', 0.5, 'sad', { face: 'sad' })] } },
      { say: 'N', text: 'Every day, {he} tried to {goal}. And every day, {he} {fail}.', scene: { actors: [A('H', 0.5, 'fall', { face: 'shock' })], fx: ['fail'] } },
      { say: 'R', text: ['{H}, just quit already. You will never {goal}!', 'Ha! Look who failed again. Give up, {H}!'], scene: { actors: [A('H', 0.32, 'sad', { face: 'sad' }), A('R', 0.68, 'laugh', { face: 'smug' })] } },
      { say: 'H', text: ['Maybe {R} is right. Maybe I should quit.', 'Why can I never win?'], scene: { actors: [A('H', 0.5, 'sad', { face: 'sad' })], fx: ['rain'] } },
      { say: 'N', text: ['But that night, {H} noticed something nobody else had.', 'But late that night, {H} found something strange.'], scene: { actors: [A('H', 0.4, 'sneak', { face: 'neutral', toX: 0.6 })], night: true } },
      { say: 'N', text: 'It was {secret}.', scene: { actors: [A('H', 0.5, 'shock', { face: 'shock' })], night: true, fx: ['sparkle'] } },
      { say: 'N', text: ['{H} practiced for seven days straight. No breaks. No excuses.', 'For a whole week, {H} practiced every single day.'], scene: { actors: [A('H', 0.15, 'run', { face: 'angry', toX: 0.85 })] } },
      { say: 'N', text: ['Then came the big day. The whole server was watching.', 'Then the big day came, and everyone showed up to watch.'], scene: { actors: [A('H', 0.32, 'idle', { face: 'neutral' }), A('R', 0.68, 'idle', { face: 'smug' })], fx: ['crowd'] } },
      { say: 'N', text: '{R} laughed... until {H} {win}.', scene: { actors: [A('H', 0.5, 'jump', { face: 'happy' })], fx: ['confetti', 'crowd'] } },
      { say: 'R', text: ['Wait... how did you do that?', 'No way. That\'s impossible!'], scene: { actors: [A('R', 0.5, 'shock', { face: 'shock' })], fx: ['shake'] } },
      { say: 'H', text: ['I never gave up. That\'s how.', 'I practiced while you were laughing.'], scene: { actors: [A('H', 0.5, 'cheer', { face: 'happy', crown: true })], fx: ['sparkle'] } },
      { say: 'N', text: 'And from that day on, nobody in {place} ever laughed at {H} again.', scene: { actors: [A('H', 0.32, 'dance', { face: 'happy', crown: true }), A('R', 0.68, 'sad', { face: 'sad' })] } },
      { say: 'N', text: ['Would you have given up? Tell me in the comments.', 'Have you ever proved someone wrong? Comment below.'], scene: { actors: [A('H', 0.5, 'cheer', { face: 'happy', crown: true })], fx: ['confetti'] } },
    ],
  },
  {
    id: 'kindness',
    titles: ['{H} gave away everything to a stranger', 'This new player had nothing, so {H} did this', 'The crying new player wasn\'t who {H} thought'],
    beats: [
      { say: 'N', text: ['This is {H}. {H} had saved for months to get {prize}.', '{H} had been saving for months to get {prize}.'], scene: { actors: [A('H', 0.5, 'idle', { face: 'happy' })], fx: ['coins'] } },
      { say: 'N', text: '{He} only needed one more coin.', scene: { actors: [A('H', 0.5, 'think', { face: 'neutral' })], pop: '99 / 100' } },
      { say: 'N', text: ['But then {H} saw a new player sitting alone, crying.', 'Then {H} saw a new player all alone, crying.'], scene: { actors: [A('H', 0.25, 'walk', { face: 'neutral', toX: 0.4 }), A('F', 0.72, 'sad', { face: 'sad', dir: -1 })], fx: ['rain'] } },
      { say: 'F', text: ['Everyone keeps kicking me out of their games. I have nothing.', 'Nobody wants to play with me. I have zero coins.'], scene: { actors: [A('F', 0.5, 'sad', { face: 'sad' })], fx: ['rain'] } },
      { say: 'R', text: ['Ha! Look at the broke new kid!', 'Ew, a new player. Go back to the lobby!'], scene: { actors: [A('F', 0.3, 'sad', { face: 'sad' }), A('R', 0.7, 'point', { face: 'smug' })] } },
      { say: 'N', text: '{H} looked at {his} savings... and gave every single coin away.', scene: { actors: [A('H', 0.3, 'idle', { face: 'happy' }), A('F', 0.7, 'shock', { face: 'shock' })], fx: ['coins'] } },
      { say: 'F', text: 'Why would you do that for me?', scene: { actors: [A('F', 0.5, 'shock', { face: 'shock' })] } },
      { say: 'H', text: ['Because nobody helped me when I was new.', 'Because everyone deserves a friend.'], scene: { actors: [A('H', 0.5, 'idle', { face: 'happy' })] } },
      { say: 'N', text: 'The next day, {H} logged in... and couldn\'t believe {his} eyes.', scene: { actors: [A('H', 0.5, 'shock', { face: 'shock' })], fx: ['flash'] } },
      { say: 'N', text: 'The crying new player was actually the owner of {place}.', scene: { actors: [A('F', 0.5, 'cheer', { face: 'smug', crown: true })], fx: ['sparkle', 'shake'] } },
      { say: 'F', text: ['You were the only one who was kind to me. So this is for you.', 'You helped me when nobody else would. Here is your reward.'], scene: { actors: [A('F', 0.3, 'point', { face: 'happy', crown: true }), A('H', 0.7, 'shock', { face: 'shock' })], fx: ['gift', 'coins'] } },
      { say: 'N', text: ['{H} got {prize}, and ten thousand coins on top.', '{H} got {prize}, plus a giant bag of coins.'], scene: { actors: [A('H', 0.5, 'cheer', { face: 'happy' })], fx: ['confetti', 'coins'], pop: '+10,000' } },
      { say: 'N', text: 'And {R}? {R} got banned for being mean.', scene: { actors: [A('R', 0.5, 'fall', { face: 'shock' })], fx: ['fail'] } },
      { say: 'N', text: ['Would you have given away your coins? Comment below.', 'Would you have helped the new player? Tell me in the comments.'], scene: { actors: [A('H', 0.32, 'dance', { face: 'happy' }), A('F', 0.68, 'dance', { face: 'happy', crown: true })] } },
    ],
  },
  {
    id: 'betrayal',
    titles: ['{F} betrayed {H} for coins', '{H} lost {his} best friend in {place}', 'My best friend left me for the richest player'],
    beats: [
      { say: 'N', text: ['{H} and {F} were best friends in {place}.', '{H} and {F} did everything together in {place}.'], scene: { actors: [A('H', 0.35, 'dance', { face: 'happy' }), A('F', 0.65, 'dance', { face: 'happy' })] } },
      { say: 'N', text: 'They made a promise to {goal} together, no matter what.', scene: { actors: [A('H', 0.35, 'idle', { face: 'happy' }), A('F', 0.65, 'idle', { face: 'happy' })], fx: ['sparkle'] } },
      { say: 'F', text: ['Best friends forever, right?', 'Together until the end, right?'], scene: { actors: [A('F', 0.5, 'cheer', { face: 'happy' })] } },
      { say: 'N', text: 'But {R}, the richest player on the server, had a plan.', scene: { actors: [A('R', 0.5, 'think', { face: 'smug' })], night: true } },
      { say: 'R', text: ['{F}, leave {H} and team up with me. I\'ll pay you a thousand coins.', 'Ditch {H}, {F}. Join my team and I\'ll make you rich.'], scene: { actors: [A('R', 0.32, 'point', { face: 'smug' }), A('F', 0.68, 'think', { face: 'neutral', dir: -1 })], fx: ['coins'] } },
      { say: 'N', text: '{F} looked at {H}... and took the coins.', scene: { actors: [A('F', 0.5, 'idle', { face: 'smug' })], fx: ['coins'], pop: '+1,000' } },
      { say: 'H', text: ['{F}? Why are you leaving me?', 'Wait, {F}! What about our promise?'], scene: { actors: [A('H', 0.32, 'sad', { face: 'sad' }), A('F', 0.68, 'walk', { face: 'neutral', dir: 1, toX: 1.15 })], fx: ['rain'] } },
      { say: 'N', text: ['Now {H} had to {goal} all alone.', 'So {H} tried to {goal} alone.'], scene: { actors: [A('H', 0.2, 'walk', { face: 'sad', toX: 0.7 })] } },
      { say: 'N', text: 'It felt impossible. {He} {fail}, again and again.', scene: { actors: [A('H', 0.5, 'fall', { face: 'shock' })], fx: ['fail'] } },
      { say: 'N', text: 'But at the very last second, someone grabbed {his} hand.', scene: { actors: [A('H', 0.38, 'shock', { face: 'shock' }), A('F', 0.66, 'point', { face: 'happy', dir: -1 })], fx: ['flash'] } },
      { say: 'N', text: 'It was {F}. {f.He} had given back every single coin.', scene: { actors: [A('F', 0.5, 'idle', { face: 'sad' })], fx: ['coins'] } },
      { say: 'F', text: ['Coins can\'t buy a real friend. I\'m sorry.', 'I made a huge mistake. You\'re worth more than any coins.'], scene: { actors: [A('H', 0.35, 'idle', { face: 'happy' }), A('F', 0.65, 'sad', { face: 'sad' })] } },
      { say: 'N', text: 'Together they {win}, and {R} was left with nothing.', scene: { actors: [A('H', 0.32, 'cheer', { face: 'happy' }), A('F', 0.68, 'cheer', { face: 'happy' })], fx: ['confetti'] } },
      { say: 'N', text: ['Would you forgive {F}? Comment below.', 'Should {H} forgive {F}? Tell me in the comments.'], scene: { actors: [A('R', 0.5, 'angry', { face: 'angry' })] } },
    ],
  },
  {
    id: 'prank',
    titles: ['{R} tried to prank {H}. Big mistake.', 'The bully of {place} got what {r.he} deserved', '{R} set a trap for {H}, but...'],
    beats: [
      { say: 'N', text: ['{R} was the biggest bully in {place}.', 'Everyone in {place} was scared of {R}.'], scene: { actors: [A('R', 0.5, 'laugh', { face: 'smug' })] } },
      { say: 'N', text: '{r.His} favorite thing to do? Pranking new players.', scene: { actors: [A('R', 0.5, 'dance', { face: 'smug' })] } },
      { say: 'N', text: ['And today, the new player was {H}.', 'Today, {r.his} target was {H}.'], scene: { actors: [A('H', 0.15, 'walk', { face: 'happy', toX: 0.5 })] } },
      { say: 'R', text: ['Watch this. I hid a trap right in front of {his} spawn.', 'This is going to be so funny. {H} will never see it coming.'], scene: { actors: [A('R', 0.5, 'sneak', { face: 'smug' })], night: true } },
      { say: 'N', text: 'It was {trap}.', scene: { actors: [A('R', 0.3, 'laugh', { face: 'smug' })], fx: ['sparkle'], night: true } },
      { say: 'N', text: 'But {H} had heard everything.', scene: { actors: [A('H', 0.5, 'think', { face: 'smug' })], night: true } },
      { say: 'H', text: ['Two can play this game.', 'Oh, {R}. You picked the wrong player.'], scene: { actors: [A('H', 0.5, 'idle', { face: 'smug' })] } },
      { say: 'N', text: '{H} quietly moved the trap, just a few blocks to the left.', scene: { actors: [A('H', 0.6, 'sneak', { face: 'smug', toX: 0.35 })], night: true } },
      { say: 'R', text: ['Any second now...', 'Come on, step on it!'], scene: { actors: [A('R', 0.5, 'think', { face: 'smug' })] } },
      { say: 'N', text: '{R} stepped back to get a better view... and fell right into {r.his} own trap.', scene: { actors: [A('R', 0.5, 'fall', { face: 'shock' })], fx: ['fail', 'shake'] } },
      { say: 'R', text: ['NOOOO! Who moved my trap?', 'This is not fair!'], scene: { actors: [A('R', 0.5, 'angry', { face: 'angry' })], fx: ['shake'] } },
      { say: 'N', text: ['The whole server saw it. And {R} never pranked anyone again.', 'Everyone saw it, and {R} was never a bully again.'], scene: { actors: [A('H', 0.32, 'laugh', { face: 'happy' }), A('R', 0.68, 'sad', { face: 'sad' })], fx: ['crowd'] } },
      { say: 'N', text: ['Was that fair? Tell me in the comments.', 'Did {R} deserve it? Comment below.'], scene: { actors: [A('H', 0.5, 'dance', { face: 'happy' })] } },
    ],
  },
  {
    id: 'mystery',
    titles: ['A strange player appears in {place} at midnight', 'Who is the stranger in {place}?', '{H} followed the midnight stranger'],
    beats: [
      { say: 'N', text: ['Every night at midnight, a strange player appeared in {place}.', 'Every night, at exactly midnight, someone strange logged into {place}.'], scene: { actors: [A('F', 0.5, 'idle', { shadow: true, face: 'neutral' })], night: true } },
      { say: 'N', text: 'No name. No face. It just stood there, watching.', scene: { actors: [A('F', 0.5, 'idle', { shadow: true, face: 'neutral' })], night: true, fx: ['shake'] } },
      { say: 'H', text: ['Hello? Who are you?', 'Hey! Are you a real player?'], scene: { actors: [A('H', 0.3, 'walk', { face: 'neutral', toX: 0.4 }), A('F', 0.72, 'idle', { shadow: true, face: 'neutral', dir: -1 })], night: true } },
      { say: 'N', text: 'The stranger didn\'t answer. It just pointed at {spot}.', scene: { actors: [A('F', 0.5, 'point', { shadow: true, face: 'neutral' })], night: true } },
      { say: 'N', text: '{H} looked closer, and found {find}.', scene: { actors: [A('H', 0.5, 'shock', { face: 'shock' })], night: true, fx: ['sparkle'] } },
      { say: 'R', text: ['Don\'t touch it, {H}! It\'s a trap!', 'Get away from that! It could be a hacker!'], scene: { actors: [A('R', 0.5, 'shock', { face: 'shock' })], night: true } },
      { say: 'N', text: ['But {H} was too curious.', 'But {H} had to know.'], scene: { actors: [A('H', 0.5, 'think', { face: 'neutral' })], night: true } },
      { say: 'N', text: 'The moment {he} touched it, the whole server started shaking.', scene: { actors: [A('H', 0.5, 'shock', { face: 'shock' })], night: true, fx: ['shake', 'flash'] } },
      { say: 'N', text: '{H} had unlocked {prize}, something nobody had seen in years.', scene: { actors: [A('H', 0.5, 'cheer', { face: 'happy', crown: true })], fx: ['confetti', 'sparkle'] } },
      { say: 'H', text: ['Thank you so much!', 'Wait, how did you know about this?'], scene: { actors: [A('H', 0.5, 'idle', { face: 'happy', crown: true, dir: 1 })] } },
      { say: 'N', text: 'But when {H} turned around, the stranger was gone.', scene: { actors: [A('H', 0.3, 'shock', { face: 'shock', crown: true, dir: 1 })], night: true } },
      { say: 'N', text: ['Some players say it was the very first player of {place}.', 'People say it was the person who built {place}.'], scene: { actors: [A('F', 0.5, 'idle', { shadow: true, face: 'neutral' })], night: true, fx: ['sparkle'] } },
      { say: 'N', text: ['Who do you think it was? Comment below.', 'Who was the stranger? Tell me your theory.'], scene: { actors: [A('H', 0.5, 'think', { face: 'neutral', crown: true })], night: true } },
    ],
  },
  {
    id: 'race',
    titles: ['{R} cheated to beat {H}', 'Cheaters never win in {place}', '{R} used a glitch. It didn\'t end well.'],
    beats: [
      { say: 'N', text: ['{H} and {R} made a bet. Whoever could {race} first would win {prize}.', '{R} challenged {H}: the first to {race} wins {prize}.'], scene: { actors: [A('H', 0.32, 'idle', { face: 'neutral' }), A('R', 0.68, 'point', { face: 'smug' })] } },
      { say: 'R', text: ['Easy. I\'ve never lost in my life.', 'You\'re going down, {H}.'], scene: { actors: [A('R', 0.5, 'laugh', { face: 'smug' })] } },
      { say: 'N', text: 'Three... two... one... GO!', scene: { actors: [A('H', 0.3, 'run', { face: 'angry', toX: 0.55 }), A('R', 0.45, 'run', { face: 'smug', toX: 0.8 })], fx: ['go', 'crowd'] } },
      { say: 'N', text: ['{H} did it the hard way, step by step.', '{H} played it fair, one step at a time.'], scene: { actors: [A('H', 0.2, 'walk', { face: 'neutral', toX: 0.6 })] } },
      { say: 'N', text: ['But {R} found a speed glitch and skipped half the map.', 'But {R} used a glitch to zoom ahead.'], scene: { actors: [A('R', 0.1, 'run', { face: 'smug', toX: 0.95 })], fx: ['flash'] } },
      { say: 'R', text: ['See you never, loser!', 'Too slow, {H}!'], scene: { actors: [A('R', 0.5, 'laugh', { face: 'smug' })] } },
      { say: 'N', text: '{H} kept going. {He} didn\'t even look back.', scene: { actors: [A('H', 0.25, 'run', { face: 'angry', toX: 0.75 })] } },
      { say: 'N', text: '{R} was one step from winning... when the glitch broke.', scene: { actors: [A('R', 0.5, 'shock', { face: 'shock' })], fx: ['flash', 'shake'] } },
      { say: 'N', text: ['{R} {fail}. Back to the very start.', 'And just like that, {R} {fail}.'], scene: { actors: [A('R', 0.5, 'fall', { face: 'shock' })], fx: ['fail'] } },
      { say: 'N', text: 'And {H}? {He} {win}, the fair way.', scene: { actors: [A('H', 0.5, 'cheer', { face: 'happy', crown: true })], fx: ['confetti', 'crowd'] } },
      { say: 'H', text: ['Cheaters never win. Remember that.', 'Next time, try playing fair.'], scene: { actors: [A('H', 0.32, 'idle', { face: 'smug', crown: true }), A('R', 0.68, 'angry', { face: 'angry' })] } },
      { say: 'N', text: ['Would you have used the glitch? Comment below.', 'Have you ever lost to a cheater? Tell me in the comments.'], scene: { actors: [A('H', 0.5, 'dance', { face: 'happy', crown: true })], fx: ['confetti'] } },
    ],
  },
];
