import React from 'react';
import { interpolate } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import type { MentalMathParams } from './index';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const MentalMathBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as MentalMathParams;
  const k = p.steps.length;
  const simT = useSimTime(timeline, k + 0.6);
  const W = size;
  const row = size * 0.125;
  const H = row * (k + 2.3);
  const bar = (y: number, label: string, color: string, frac: number, done: boolean) => (
    <g>
      <text x={W * 0.03} y={y} fontFamily={theme.font} fontWeight={800} fontSize={size * 0.04} fill={color}>
        {label}
      </text>
      <rect x={W * 0.03} y={y + 10} width={W * 0.94} height={size * 0.032} rx={size * 0.016} fill={theme.panel} />
      <rect x={W * 0.03} y={y + 10} width={Math.max(W * 0.94 * frac, 2)} height={size * 0.032} rx={size * 0.016} fill={color} />
      {done && <text x={W * 0.97} y={y} textAnchor="end" fontFamily={theme.font} fontWeight={800} fontSize={size * 0.04} fill={theme.good}>done!</text>}
    </g>
  );
  const trick = Math.min(1, simT / k);
  const top = row * 1.5;
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.03 }}>
      <svg width={W} height={H}>
        {bar(size * 0.045, `Slow way: ${p.slow}`, theme.dim, trick * 0.4, false)}
        {bar(size * 0.045 + row * 0.62, 'Trick', COLORS[1], trick, trick >= 1)}
        {p.steps.map((s, i) => {
          const a = interpolate(simT, [i, i + 0.5], [0, 1], clamp);
          const y = top + row * (i + 0.5);
          const last = i === k - 1;
          return (
            <g key={i} opacity={a} transform={`translate(${(1 - a) * 40} 0)`}>
              <circle cx={W * 0.07} cy={y} r={size * 0.035} fill={COLORS[i % 3]} />
              <text x={W * 0.07} y={y + size * 0.016} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={size * 0.044} fill={theme.bg}>
                {i + 1}
              </text>
              <text x={W * 0.14} y={y - size * 0.008} fontFamily={theme.font} fontWeight={700} fontSize={size * 0.037} fill={theme.dim}>
                {s.text}
              </text>
              <text x={W * 0.14} y={y + size * (last ? 0.062 : 0.052)} fontFamily={theme.font} fontWeight={800} fontSize={last ? size * 0.065 : size * 0.058} fill={last ? theme.good : theme.text}>
                {s.value}
              </text>
            </g>
          );
        })}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size * 0.8} />
    </div>
  );
};
