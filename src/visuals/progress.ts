import { interpolate, useCurrentFrame } from 'remotion';
import type { Timeline } from '../core/types';

/** 0..1 progress of the reveal animation: starts while "lock in" is spoken, ends just as the answer is said. */
export function useReveal(timeline: Timeline, tail = 15): number {
  const frame = useCurrentFrame();
  const run = timeline.lines.find((l) => l.id === 's0')!;
  const start = run.from + (run.to - run.from) * 0.3;
  const end = Math.max(timeline.reveals[1] + tail, start + 60);
  return interpolate(frame, [start, end], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}

/** Sub-range of p mapped to 0..1 with smooth easing. */
export const seg = (p: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
