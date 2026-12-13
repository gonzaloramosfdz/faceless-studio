import React from 'react';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { seg, useReveal } from '../../visuals/progress';
import type { MatchParams, Spot } from './index';
import { WIDTHS } from './index';

const SLOT_X = [0, 13, 26, 39, 52];
type Geo = { x1: number; y1: number; x2: number; y2: number };
const H0 = 1.3, H1 = 8.7;

/** Where one stick lies, in viewBox units. Digits are 10 wide and 20 tall. */
function geo([slot, bit]: Spot): Geo {
  const x = SLOT_X[slot];
  if (slot === 1) return bit === 0 ? { x1: x + H0, y1: 10, x2: x + H1, y2: 10 } : { x1: x + 5, y1: 6.3, x2: x + 5, y2: 13.7 };
  if (slot === 3) {
    const y = bit === 0 ? 7.5 : 12.5;
    return { x1: x + H0, y1: y, x2: x + H1, y2: y };
  }
  // Bits a..g = 0..6: top, upper right, lower right, bottom, lower left, upper left, middle.
  switch (bit) {
    case 0: return { x1: x + H0, y1: 0, x2: x + H1, y2: 0 };
    case 1: return { x1: x + 10, y1: H0, x2: x + 10, y2: H1 };
    case 2: return { x1: x + 10, y1: 10 + H0, x2: x + 10, y2: 10 + H1 };
    case 3: return { x1: x + H0, y1: 20, x2: x + H1, y2: 20 };
    case 4: return { x1: x, y1: 10 + H0, x2: x, y2: 10 + H1 };
    case 5: return { x1: x, y1: H0, x2: x, y2: H1 };
    default: return { x1: x + H0, y1: 10, x2: x + H1, y2: 10 };
  }
}

const Stick: React.FC<{ g: Geo; o?: number; glow?: string; dy?: number }> = ({ g, o = 1, glow, dy = 0 }) => (
  <g opacity={o} transform={`translate(0 ${dy})`}>
    {glow && <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={glow} strokeWidth={4.2} strokeLinecap="round" opacity={0.85} />}
    <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="#e0b25f" strokeWidth={2.4} strokeLinecap="round" />
    <circle cx={g.x1} cy={g.y1} r={1.3} fill="#ef4444" />
  </g>
);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const MatchsticksBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as MatchParams;
  const t = useReveal(timeline);
  const flash = seg(t, 0, 0.2);
  const travel = seg(t, 0.25, 0.75);
  const spotEq = (a: Spot | null, b: Spot) => !!a && a[0] === b[0] && a[1] === b[1];

  const fixed: React.ReactNode[] = [];
  p.start.forEach((m, slot) => {
    for (let b = 0; b < WIDTHS[slot]; b++) {
      if (!((m >> b) & 1)) continue;
      if (spotEq(p.from, [slot, b])) continue;
      fixed.push(<Stick key={`${slot}-${b}`} g={geo([slot, b])} />);
    }
  });

  let mover: React.ReactNode = null;
  if (p.from && p.to) {
    const a = geo(p.from), b = geo(p.to);
    const g = { x1: lerp(a.x1, b.x1, travel), y1: lerp(a.y1, b.y1, travel), x2: lerp(a.x2, b.x2, travel), y2: lerp(a.y2, b.y2, travel) };
    mover = <Stick g={g} dy={-5 * Math.sin(Math.PI * travel)} glow={t > 0 ? (travel < 1 ? '#ef4444' : theme.good) : undefined} />;
  } else if (p.from) {
    mover = <Stick g={geo(p.from)} dy={-14 * travel} o={1 - travel} glow={t > 0 ? '#ef4444' : undefined} />;
  } else if (p.to) {
    mover = <Stick g={geo(p.to)} dy={14 * (1 - travel)} o={travel} glow={travel > 0.9 ? theme.good : undefined} />;
  }
  const pulse = p.from && flash > 0 && travel === 0 ? 0.5 + 0.5 * Math.sin(flash * 18) : 1;

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.04 }}>
      <svg width={size} height={size * 0.42} viewBox="-5 -6 72 32" style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {fixed}
        <g opacity={pulse}>{mover}</g>
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
