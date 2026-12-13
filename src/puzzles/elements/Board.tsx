import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { BarChart, SourceTag } from '../BarChart';
import { ELEMENTS, tablePos, type ElementsParams } from './index';

const ZS = ELEMENTS.map((e) => e.z);

/** Mini periodic table (118 cells) with the three elements lit up, plus a bar for each. */
export const ElementsBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as ElementsParams;
  const frame = useCurrentFrame();
  const t = useSimTime(timeline, 1);
  const done = frame >= timeline.reveals[1];
  const cell = (size * 0.84) / 18;
  const TW = cell * 18;
  const TH = cell * 9 + 8;
  const lit = new Map(p.rows.map((r, i) => [r.z, i]));
  const frac = (() => {
    const mx = Math.max(...p.rows.map((r) => r.value));
    return p.rows.map((r) => r.value / mx);
  })();
  const rows = p.rows.map((r, i) => ({ label: r.label, frac: frac[i], text: r.text, color: COLORS[i] }));
  const pulse = 0.5 + 0.5 * Math.sin(frame / 5);
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.02, marginTop: 24 }}>
      <svg width={TW} height={TH}>
        {ZS.map((z) => {
          const { row, col } = tablePos(z);
          const y = row * cell + (row >= 7 ? 8 : 0);
          const i = lit.get(z);
          const win = done && i === puzzle.answerIndex;
          return (
            <g key={z}>
              <rect x={col * cell + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={4} fill={i === undefined ? theme.panel : COLORS[i]} opacity={i === undefined ? 0.8 : 0.6 + 0.4 * pulse * (win ? 1 : 0.5)} stroke={win ? theme.good : 'none'} strokeWidth={win ? 3 : 0} />
              {i !== undefined && (
                <text x={col * cell + cell / 2} y={y + cell * 0.68} textAnchor="middle" fill={theme.bg} fontFamily={theme.font} fontWeight={800} fontSize={cell * 0.5}>
                  {p.rows[i].symbol}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <BarChart rows={rows} t={t} W={size} win={puzzle.answerIndex} done={done} rowH={64} note={p.variant === 'protons' ? 'bar length = number of protons' : undefined} />
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
      <SourceTag text={p.source} size={size} />
    </div>
  );
};
