// Shared SVG pieces for the data/math boards: animated horizontal bars and a source line.
import React from 'react';
import { theme } from '../visuals/theme';

export interface BarRow {
  label: string;
  /** Final bar length as a fraction (0..1) of the full width. */
  frac: number;
  text: string;
  color: string;
}

/** Bars grow with `t` (0..1). The row at `win` is outlined once `done` is true. Width `W`; roughly 78 px per row. */
export const BarChart: React.FC<{ rows: BarRow[]; t: number; W: number; win?: number; done?: boolean; note?: string; rowH?: number; stagger?: boolean }> = ({ rows, t, W, win, done, note, rowH: rowHProp, stagger }) => {
  const labelW = W * 0.29;
  const valueW = W * 0.3;
  const barW = W - labelW - valueW;
  const rowH = rowHProp ?? 82;
  const H = rows.length * rowH + (note ? 34 : 0);
  return (
    <svg width={W} height={H}>
      {rows.map((r, i) => {
        const y = i * rowH + 10;
        const ti = stagger ? Math.max(0, Math.min(1, t * rows.length - i)) : t;
        const len = Math.max(4, barW * r.frac * ti);
        const isWin = done && i === win;
        return (
          <g key={i} opacity={done && !isWin ? 0.5 : 1}>
            <text x={labelW - 14} y={y + 40} textAnchor="end" fill={r.color} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.043}>
              {r.label}
            </text>
            <rect x={labelW} y={y + 6} width={len} height={rowH - 34} rx={10} fill={r.color} stroke={isWin ? theme.good : 'none'} strokeWidth={isWin ? 5 : 0} />
            <text x={labelW + len + 12} y={y + 42} fill={theme.text} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.04} opacity={ti > 0.15 ? 1 : 0}>
              {r.text}
            </text>
          </g>
        );
      })}
      {note && (
        <text x={W / 2} y={H - 8} textAnchor="middle" fill={theme.dim} fontFamily={theme.font} fontWeight={500} fontSize={W * 0.032}>
          {note}
        </text>
      )}
    </svg>
  );
};

export const SourceTag: React.FC<{ text: string; size: number }> = ({ text, size }) => (
  <div style={{ fontFamily: theme.font, fontWeight: 500, fontSize: size * 0.034, color: theme.dim, textAlign: 'center' }}>{text}</div>
);
