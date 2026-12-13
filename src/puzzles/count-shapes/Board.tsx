import React from 'react';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact } from '../../visuals/quiz';
import { useReveal } from '../../visuals/progress';
import type { CountParams } from './index';

const VW = 100;
const VH = 62;

export const CountShapesBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as CountParams;
  const t = useReveal(timeline, 10);
  const xs = p.lines.flatMap((l) => [l[0], l[2]]);
  const ys = p.lines.flatMap((l) => [l[1], l[3]]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const k = Math.min((VW - 14) / (maxX - minX), (VH - 12) / (maxY - minY));
  const ox = (VW - k * (maxX - minX)) / 2 - k * minX;
  // SVG y grows downward; figures are drawn with y up.
  const oy = (VH + k * (maxY - minY)) / 2 + k * minY;
  const X = (x: number) => ox + k * x;
  const Y = (y: number) => oy - k * y;

  const done = t >= 1;
  const n = p.total;
  const idx = Math.min(n - 1, Math.floor(t * n));
  const shown = t <= 0 ? 0 : done ? n : idx + 1;
  const cur = t > 0 && !done ? p.shapes[idx] : null;
  const poly = (s: number[][]) => s.map((q) => `${X(q[0])},${Y(q[1])}`).join(' ');
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.03 }}>
      <svg width={size} height={(size * VH) / 100} viewBox={`0 0 ${VW} ${VH}`} style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {cur && <polygon points={poly(cur)} fill={COLORS[0]} fillOpacity={0.7} stroke={COLORS[0]} strokeWidth={1.2} strokeLinejoin="round" />}
        {p.lines.map((l, i) => (
          <line key={i} x1={X(l[0])} y1={Y(l[1])} x2={X(l[2])} y2={Y(l[3])} stroke={theme.text} strokeWidth={0.9} strokeLinecap="round" />
        ))}
        {cur && <polygon points={poly(cur)} fill="none" stroke={COLORS[0]} strokeWidth={1.4} strokeLinejoin="round" />}
        <text x={95} y={11} textAnchor="end" fontFamily={theme.font} fontWeight={800} fontSize={done ? 12 : 10} fill={done ? theme.good : COLORS[1]}>
          {shown}
        </text>
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
