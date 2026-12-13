import type { Line, Timeline, TimedLine, SfxEvent } from './types';

export const FPS = 30;
const GAP = 0.3; // seconds of silence between sentences
const TAIL = 1.6; // hold on the solved puzzle

/** Lays sentences on a frame grid from their measured audio lengths. */
export function buildTimeline(
  lines: Line[],
  audio: Record<string, { file: string; seconds: number }>,
  thinkSeconds = 6,
): Timeline {
  const COUNTDOWN = thinkSeconds;
  const f = (s: number) => Math.round(s * FPS);
  let t = 0.4;
  const timed: TimedLine[] = [];
  const sfx: SfxEvent[] = [];
  const reveals: number[] = [];
  let countdown = { from: 0, to: 0 };
  const lastHook = lines.map((l) => l.kind).lastIndexOf('hook');

  lines.forEach((line, i) => {
    const a = audio[line.id];
    if (!a) throw new Error(`no audio for line ${line.id}`);
    timed.push({ ...line, from: f(t), to: f(t + a.seconds), audio: a.file });
    if (line.kind === 'step' && line.step !== undefined && reveals[line.step] === undefined) {
      // The number appears as the sentence finishes, when the result is spoken.
      const at = f(t + a.seconds * 0.72);
      reveals[line.step] = at;
      sfx.push({ type: 'pop', frame: at });
    }
    t += a.seconds + GAP;
    if (i === lastHook) {
      countdown = { from: f(t), to: f(t + COUNTDOWN) };
      for (let s = 0; s < COUNTDOWN; s++) sfx.push({ type: 'tick', frame: f(t + s) });
      t += COUNTDOWN + GAP;
    }
    if (line.kind === 'final') sfx.push({ type: 'chime', frame: f(t - a.seconds - GAP) });
  });

  for (let i = 0; i < reveals.length; i++) if (reveals[i] === undefined) reveals[i] = f(t);
  return { fps: FPS, durationInFrames: f(t + TAIL), lines: timed, countdown, reveals, sfx };
}

/** Story shorts: one shot per sentence, cut straight to the next with a short breath, no thinking timer. */
export function buildStoryTimeline(
  lines: Line[],
  audio: Record<string, { file: string; seconds: number }>,
  fxOf: (step: number) => string[] = () => [],
): Timeline {
  const f = (s: number) => Math.round(s * FPS);
  let t = 0.25;
  const timed: TimedLine[] = [];
  const sfx: SfxEvent[] = [];
  const reveals: number[] = [];
  const FX_SOUND: Record<string, SfxEvent['type']> = { coins: 'coin', fail: 'fail', flash: 'boom', shake: 'boom', confetti: 'cheer', sparkle: 'sparkle', gift: 'sparkle', go: 'boom' };
  lines.forEach((line, i) => {
    const a = audio[line.id];
    if (!a) throw new Error(`no audio for line ${line.id}`);
    const from = f(t);
    timed.push({ ...line, from, to: f(t + a.seconds), audio: a.file });
    reveals.push(i === 0 ? 0 : from - 2);
    if (i > 0) sfx.push({ type: 'whoosh', frame: Math.max(0, from - 4) });
    const seen = new Set<string>();
    for (const fx of fxOf(i)) {
      const s = FX_SOUND[fx];
      if (s && !seen.has(s)) sfx.push({ type: s, frame: from + 3 });
      seen.add(s ?? fx);
    }
    t += a.seconds + 0.18;
  });
  const end = f(t + 0.9);
  // countdown is unused by stories; its start marks the frame used for the thumbnail (the shot before the ending).
  const thumb = timed[Math.max(0, timed.length - 5)].from + 8;
  return { fps: FPS, durationInFrames: end, lines: timed, countdown: { from: thumb, to: thumb }, reveals, sfx, music: 'story' };
}
