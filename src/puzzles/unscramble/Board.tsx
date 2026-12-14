import React from 'react';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { seg, useReveal } from '../../visuals/progress';
import type { WordParams } from './index';

export const UnscrambleBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as WordParams;
  const t = useReveal(timeline);
  const n = p.tiles.length, m = p.word.length;
  const W = 900;
  const tile = Math.min(104, (W - 40) / n - 8);
  const slot = Math.min(110, (W - 40) / m - 8);
  const rowX = (count: number, w: number, i: number) => (W - count * (w + 8) + 8) / 2 + i * (w + 8);
  const topY = 40, botY = 40 + tile + 150;
  const H = botY + slot + 60;

  const slotOf: Record<number, number> = {};
  p.order.forEach((tileIdx, s) => { slotOf[tileIdx] = s; });

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.035 }}>
      <svg width={size} height={size * (H / W)} viewBox={`0 0 ${W} ${H}`} style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {Array.from({ length: m }, (_, s) => (
          <rect key={s} x={rowX(m, slot, s)} y={botY} width={slot} height={slot} rx={16} fill="none" stroke={theme.line} strokeWidth={4} strokeDasharray="12 10" />
        ))}
        {[...p.tiles].map((ch, i) => {
          const s = slotOf[i];
          const used = s !== undefined;
          // Each tile leaves in turn, lifts, slides across and settles into its slot.
          const start = used ? 0.05 + 0.6 * (s / m) : 0;
          const k = used ? seg(t, start, start + 0.3) : 0;
          const x0 = rowX(n, tile, i), y0 = topY;
          const x1 = used ? rowX(m, slot, s) + (slot - tile) / 2 : x0, y1 = used ? botY + (slot - tile) / 2 : y0;
          const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - 36 * Math.sin(Math.PI * k);
          const fade = !used ? 1 - 0.65 * seg(t, 0.7, 0.9) : 1;
          const done = used && k >= 1;
          return (
            <g key={i} opacity={fade} transform={`translate(${x} ${y})`}>
              <rect width={tile} height={tile} rx={16} fill={done ? theme.good : theme.accent} stroke="#0b1020" strokeWidth={4} />
              <text x={tile / 2} y={tile * 0.7} textAnchor="middle" fontSize={tile * 0.62} fontWeight={900} fill="#0b1020" fontFamily={theme.font}>{ch.toUpperCase()}</text>
            </g>
          );
        })}
        {p.variant === 'make' && (
          <text x={W / 2} y={topY + tile + 70} textAnchor="middle" fontSize={34} fontWeight={800} fill={theme.dim} fontFamily={theme.font} opacity={1 - seg(t, 0.7, 0.9)}>
            use each tile once
          </text>
        )}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
