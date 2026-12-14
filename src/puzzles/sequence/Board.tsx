import React from 'react';
import { interpolate } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import type { SequenceParams } from './index';

export const SequenceBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as SequenceParams;
  const n = p.shown.length;
  const slots = n + 1;
  const W = size;
  const slotW = W / slots;
  const boxW = slotW * 0.8;
  const boxH = Math.min(boxW * 1.05, 110);
  const H = boxH + 150;
  const boxY = 110;
  const simT = useSimTime(timeline, n + 1);
  const digits = Math.max(...p.shown.map((v) => String(v).length), String(p.next).length);
  const fs = Math.min(54, (boxW * 0.9) / (Math.max(2, digits) * 0.62));
  const cx = (i: number) => slotW * i + slotW / 2;
  const all = [...p.shown, p.next];

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.035 }}>
      <svg width={W} height={H}>
        {all.map((v, i) => {
          const last = i === n;
          const shownNow = !last || simT >= n;
          const pop = last ? interpolate(simT, [n, n + 0.4], [0.7, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
          return (
            <g key={i} transform={`translate(${cx(i)} ${boxY + boxH / 2}) scale(${pop})`}>
              <rect x={-boxW / 2} y={-boxH / 2} width={boxW} height={boxH} rx={16} fill={last && shownNow ? theme.good : theme.panel} stroke={last ? theme.good : theme.line} strokeWidth={4} />
              <text x={0} y={fs * 0.35} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={fs} fill={last ? (shownNow ? theme.bg : theme.accent) : theme.text}>
                {last && !shownNow ? '?' : v}
              </text>
            </g>
          );
        })}
        {p.ops.map((op, i) => {
          const prog = interpolate(simT, [i, i + 0.7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          if (prog <= 0) return null;
          const x1 = cx(i) + 6, x2 = cx(i + 1) - 6;
          const y0 = boxY - 6;
          const mid = (x1 + x2) / 2;
          const xe = x1 + (x2 - x1) * prog;
          const ye = y0 - 44 * Math.sin(Math.PI * prog);
          const color = COLORS[i % 3];
          return (
            <g key={i}>
              <path d={`M ${x1} ${y0} Q ${mid} ${y0 - 88} ${x2} ${y0}`} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${prog * 400} 400`} />
              {prog > 0.85 && <polygon points={`${x2},${y0 + 2} ${x2 - 14},${y0 - 14} ${x2 - 2},${y0 - 17}`} fill={color} />}
              <circle cx={xe} cy={ye} r={6} fill={color} opacity={prog < 1 ? 1 : 0} />
              <text x={mid} y={y0 - 54} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={Math.min(34, slotW * 0.26)} fill={color} opacity={prog}>
                {op}
              </text>
            </g>
          );
        })}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.ruleText[0].toUpperCase() + p.ruleText.slice(1)} timeline={timeline} size={size * 0.8} />
    </div>
  );
};
