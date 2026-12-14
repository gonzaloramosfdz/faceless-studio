import React from 'react';
import { spring, useCurrentFrame } from 'remotion';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import type { Cell, MazeParams, Side } from './index';

const WALL = '#dfe6ff';
const BAD = '#ff4d5e';

const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');

/** Position along a walk at fractional step `t`. */
function at(walk: Cell[], t: number): [number, number] {
  const i = Math.min(walk.length - 1, Math.max(0, Math.floor(t)));
  const j = Math.min(walk.length - 1, i + 1);
  const f = Math.min(1, t - i);
  return [walk[i][0] + (walk[j][0] - walk[i][0]) * f, walk[i][1] + (walk[j][1] - walk[i][1]) * f];
}

export const MazeBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const frame = useCurrentFrame();
  const p = puzzle.params as MazeParams;
  const W = size;
  const H = size * 0.9;
  const m = size * 0.08;
  const cell = (H - 2 * m) / p.h;
  const x0 = (W - cell * p.w) / 2;
  const y0 = m;
  const cx = (x: number) => x0 + (x + 0.5) * cell;
  const cy = (y: number) => y0 + (y + 0.5) * cell;
  const t = useSimTime(timeline, 1);
  const shortest = p.variant === 'shortest';
  const maxLen = Math.max(...p.walks.map((w) => w.length - 1));
  const idx = (i: number) => {
    const len = p.walks[i].length - 1;
    return shortest ? Math.min(len, t * maxLen) : t * len;
  };
  const gaps = new Set<string>();
  for (const q of [...p.pts, p.anchor]) if (q.side !== 'in') gaps.add(`${q.x},${q.y},${q.side}`);
  const gap = (x: number, y: number, s: Side) => gaps.has(`${x},${y},${s}`);

  const segs: React.ReactNode[] = [];
  const line = (key: string, x1: number, y1: number, x2: number, y2: number) =>
    segs.push(<line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={WALL} strokeWidth={cell * 0.1} strokeLinecap="round" />);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const L = x0 + x * cell, T = y0 + y * cell;
      if (x < p.w - 1 && !p.right[y][x]) line(`r${x},${y}`, L + cell, T, L + cell, T + cell);
      if (y < p.h - 1 && !p.down[y][x]) line(`d${x},${y}`, L, T + cell, L + cell, T + cell);
      if (y === 0 && !gap(x, y, 'N')) line(`n${x}`, L, T, L + cell, T);
      if (y === p.h - 1 && !gap(x, y, 'S')) line(`s${x}`, L, T + cell, L + cell, T + cell);
      if (x === 0 && !gap(x, y, 'W')) line(`w${y}`, L, T, L, T + cell);
      if (x === p.w - 1 && !gap(x, y, 'E')) line(`e${y}`, L + cell, T, L + cell, T + cell);
    }
  }

  /** Centre of a badge: outside the border gap for entrances, inside the cell for keys. */
  const badge = (q: { x: number; y: number; side: Side }): [number, number] => {
    const off = cell * 0.62;
    if (q.side === 'N') return [cx(q.x), cy(q.y) - off - cell * 0.3];
    if (q.side === 'S') return [cx(q.x), cy(q.y) + off + cell * 0.3];
    if (q.side === 'W') return [cx(q.x) - off - cell * 0.3, cy(q.y)];
    if (q.side === 'E') return [cx(q.x) + off + cell * 0.3, cy(q.y)];
    return [cx(q.x), cy(q.y)];
  };
  const exitStyle = p.variant === 'exit';
  const startStyle = exitStyle || p.variant === 'key';
  const doneAt = timeline.reveals[1];
  const pop = spring({ frame: frame - doneAt, fps: 30, config: { damping: 8 } });
  const r = cell * 0.38;

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <svg width={W} height={H}>
        <rect x={x0} y={y0} width={cell * p.w} height={cell * p.h} rx={6} fill={theme.panel} />
        {/* trails and flashes under the walls */}
        {p.walks.map((w, i) => {
          const k = idx(i);
          const cells = w.slice(0, Math.floor(k) + 1);
          const now = at(w, k);
          const pts = [...cells.map((c) => `${cx(c[0])},${cy(c[1])}`), `${cx(now[0])},${cy(now[1])}`].join(' ');
          return t > 0 ? (
            <polyline key={i} points={pts} fill="none" stroke={COLORS[i]} strokeWidth={cell * 0.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.45} />
          ) : null;
        })}
        {p.flash.map((cells, i) =>
          cells.map((c) => {
            const hit = p.walks[i].findIndex((q) => q[0] === c[0] && q[1] === c[1]);
            const age = idx(i) - hit;
            if (t <= 0 || age < 0) return null;
            const pulse = 0.75 + 0.25 * Math.sin(age * 2.2);
            return (
              <g key={`${i}-${c}`} opacity={pulse}>
                <circle cx={cx(c[0])} cy={cy(c[1])} r={cell * 0.34} fill={BAD} />
                <path d={`M${cx(c[0]) - cell * 0.14} ${cy(c[1]) - cell * 0.14} l${cell * 0.28} ${cell * 0.28} m0 ${-cell * 0.28} l${-cell * 0.28} ${cell * 0.28}`} stroke="#fff" strokeWidth={cell * 0.08} strokeLinecap="round" />
              </g>
            );
          }),
        )}
        {segs}
        {/* anchor */}
        {startStyle ? (
          <g>
            <circle cx={cx(p.anchor.x)} cy={cy(p.anchor.y)} r={r} fill={theme.good} stroke={theme.bg} strokeWidth={4} />
            <text x={cx(p.anchor.x)} y={cy(p.anchor.y) + cell * 0.14} fill={theme.bg} fontFamily={theme.font} fontWeight={900} fontSize={cell * 0.38} textAnchor="middle">
              GO
            </text>
          </g>
        ) : (
          <polygon
            points={star(...badge(p.anchor), cell * 0.5 * (1 + (frame >= doneAt ? 0.25 * pop : 0)))}
            transform={p.anchor.side === 'in' ? undefined : undefined}
            fill={theme.accent}
            stroke={theme.bg}
            strokeWidth={3}
            strokeLinejoin="round"
          />
        )}
        {/* labelled points */}
        {p.pts.map((q, i) => {
          const [bx, by] = badge(q);
          const win = frame >= doneAt && i === puzzle.answerIndex;
          return (
            <g key={q.label}>
              <rect x={bx - r} y={by - r} width={2 * r} height={2 * r} rx={cell * 0.14} fill={COLORS[i]} stroke={win ? theme.good : theme.bg} strokeWidth={win ? 6 : 3} />
              <text x={bx} y={by + cell * 0.17} fill={theme.bg} fontFamily={theme.font} fontWeight={900} fontSize={cell * 0.5} textAnchor="middle">
                {q.label}
              </text>
            </g>
          );
        })}
        {/* runners */}
        {t > 0 &&
          p.walks.map((w, i) => {
            const [rx, ry] = at(w, idx(i));
            return <circle key={i} cx={cx(rx)} cy={cy(ry)} r={cell * 0.22} fill={COLORS[i]} stroke="#fff" strokeWidth={4} />;
          })}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={(p as MazeParams).fact} timeline={timeline} size={size} />
    </div>
  );
};
