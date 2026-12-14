import React from 'react';
import { useCurrentFrame } from 'remotion';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { useReveal } from '../../visuals/progress';
import type { GaltonParams } from './index';

const GAP = 0.07; // seconds between releases
const ROW = 0.2; // seconds per peg
const font = { fontFamily: theme.font, fontWeight: 800 } as const;
const smooth = (s: number) => s * s * (3 - 2 * s);

export const GaltonBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as GaltonParams;
  const frame = useCurrentFrame();
  const { rows: R, balls: N, paths, bins } = p;
  const total = (N - 1) * GAP + R * ROW + 0.3;
  const t = useReveal(timeline, 0) * total;
  const answered = frame >= timeline.reveals[1];

  const B = R + 1;
  const dx = 96 / B;
  const dy = 5;
  const y0 = 9;
  const rad = Math.min(2.4, dx * 0.22);
  const binTop = y0 + R * dy + 1;
  const maxStack = Math.ceil(Math.max(...bins) / 2);
  const floor = binTop + Math.max(maxStack, 5) * rad * 2 + 2;
  const H = floor + 11;
  const px = (k: number, row: number) => 50 + (k - row / 2) * dx;
  const py = (row: number) => y0 + row * dy;

  // Slot of ball i inside its bin (by release order).
  const seen = Array.from({ length: B }, () => 0);
  const dest = paths.map((path) => {
    const k = path.reduce((a, b) => a + b, 0);
    return { k, slot: seen[k]++ };
  });
  const slotXY = (k: number, slot: number) => ({
    x: px(k, R) + (slot % 2 === 0 ? -rad : rad) * 1.02,
    y: floor - rad - Math.floor(slot / 2) * rad * 2,
  });

  const arrived = Array.from({ length: B }, () => 0);
  const dots: React.ReactNode[] = [];
  paths.forEach((path, i) => {
    const local = t - i * GAP;
    if (local < 0) return;
    const rowF = local / ROW; // 0..R : peg index being travelled
    const { k: kEnd, slot } = dest[i];
    let x: number, y: number;
    if (rowF >= R) {
      const { x: sx, y: sy } = slotXY(kEnd, slot);
      const s = Math.min(1, (rowF - R) / 1.2);
      // last drop from peg row to the slot, accelerating
      const fromX = px(kEnd, R), fromY = py(R - 1) + dy;
      x = fromX + (sx - fromX) * smooth(s);
      y = fromY + (sy - fromY) * (s * s);
      if (s >= 1) arrived[kEnd]++;
    } else {
      const row = Math.floor(rowF);
      const s = rowF - row;
      let k = 0;
      for (let r = 0; r < row; r++) k += path[r];
      const k2 = k + path[row];
      x = px(k, row) + (px(k2, row + 1) - px(k, row)) * smooth(Math.min(1, s * 1.15));
      y = py(row) - 3 + (dy) * (0.2 * s + 0.8 * s * s) + (row === 0 ? 0 : 0);
      if (row === 0 && s < 0.01) y = py(0) - 3;
    }
    dots.push(<circle key={i} cx={x} cy={y} r={rad} fill={i % 3 === 0 ? '#fb923c' : i % 3 === 1 ? '#5eead4' : '#f472b6'} />);
  });

  const pegs: React.ReactNode[] = [];
  for (let row = 0; row < R; row++) {
    for (let j = 0; j <= row; j++) {
      const bump = p.bumper && p.bumper.row === row && p.bumper.col === j;
      pegs.push(<circle key={`${row}-${j}`} cx={px(j, row)} cy={py(row) + 0.5} r={bump ? 1.5 : 0.8} fill={bump ? '#ef4444' : theme.dim} />);
      if (bump) {
        const dir = p.bumper!.dir ? 1 : -1;
        pegs.push(<path key="arrow" d={`M${px(j, row)} ${py(row) + 3.4} l${dir * 2.6} 0 m${-dir * 1} -1 l${dir * 1} 1 l${-dir * 1} 1`} stroke="#ef4444" strokeWidth={0.6} fill="none" />);
      }
    }
  }

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.035 }}>
      <svg width={size} height={(size * H) / 100} viewBox={`0 0 100 ${H}`} style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {Array.from({ length: B }, (_, k) => {
          const hot = answered && p.focus.includes(k);
          return (
            <g key={k}>
              <rect x={px(k, R) - dx / 2 + 0.3} y={binTop} width={dx - 0.6} height={floor - binTop} fill={hot ? theme.good : 'none'} opacity={hot ? 0.28 : 1} stroke={hot ? theme.good : theme.line} strokeWidth={0.35} />
              <text x={px(k, R)} y={floor + 4.2} textAnchor="middle" fill={hot ? theme.good : theme.dim} fontSize={3.4} {...font}>{k + 1}</text>
              <text x={px(k, R)} y={floor + 8.6} textAnchor="middle" fill={hot ? theme.good : theme.text} fontSize={4} {...font}>{arrived[k]}</text>
            </g>
          );
        })}
        {pegs}
        {dots}
        <text x={3} y={5} fill={theme.dim} fontSize={3.2} {...font}>
          {p.variant === 'tilt' ? `tilted ${p.pRight > 0.5 ? 'right' : 'left'}` : p.variant === 'bumper' ? 'red peg: always kicks one way' : `${N} balls`}
        </text>
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
