import React from 'react';
import { useCurrentFrame } from 'remotion';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { useReveal } from '../../visuals/progress';
import { NAME } from './index';
import type { SortParams } from './index';

const LANE_H = 24;
const font = { fontFamily: theme.font, fontWeight: 800 } as const;

export const SortRaceBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as SortParams;
  const frame = useCurrentFrame();
  const f = useReveal(timeline, 0);
  const answered = frame >= timeline.reveals[1];
  const maxCost = Math.max(...p.lanes.map((l) => l.cost));
  const n = p.input.length;
  const bw = 96 / n;
  const barMax = 12.5;

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.035 }}>
      <svg width={size} height={size * 0.78} viewBox={`0 0 100 ${LANE_H * 3 + 8}`} style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        <text x={50} y={5} textAnchor="middle" fill={theme.dim} fontSize={3.2} {...font}>score = comparisons + moves</text>
        {p.lanes.map((lane, li) => {
          const pos = Math.min(lane.cost, f * maxCost);
          const k = Math.min(lane.cost - 1, Math.floor(pos));
          const done = pos >= lane.cost;
          const s = done ? 1 : pos - k;
          const a = lane.frames[done ? lane.cost : k], b = lane.frames[done ? lane.cost : k + 1];
          const hot = done || lane.cost === 0 ? null : lane.hl[k];
          const moving = !done && lane.kind[k] === 'm';
          const winner = answered && li === p.target;
          const y0 = 8 + li * LANE_H;
          const count = Math.floor(pos);
          return (
            <g key={li} opacity={answered && !winner ? 0.45 : 1}>
              <rect x={1} y={y0} width={98} height={LANE_H - 1.5} rx={2} fill="none" stroke={winner ? theme.good : theme.line} strokeWidth={winner ? 0.9 : 0.4} />
              <text x={3} y={y0 + 5} fill={done ? theme.good : theme.text} fontSize={4.2} {...font}>{NAME[lane.algo]}</text>
              <text x={97} y={y0 + 5} textAnchor="end" fill={done ? theme.good : theme.accent} fontSize={4.2} {...font}>
                {done ? `done: ${lane.cost}` : count}
              </text>
              {a.map((v, i) => {
                const h = ((a[i] + (b[i] - a[i]) * s) / n) * barMax;
                const touched = hot && (hot[0] === i || hot[1] === i);
                const fill = done ? theme.good : touched ? (moving ? '#f472b6' : theme.accent) : '#7dd3fc';
                return <rect key={i} x={2 + i * bw + 0.4} y={y0 + LANE_H - 3 - h} width={bw - 0.8} height={h} rx={0.6} fill={fill} />;
              })}
            </g>
          );
        })}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
