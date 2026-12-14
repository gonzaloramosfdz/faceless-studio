import React from 'react';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { seg, useReveal } from '../../visuals/progress';
import type { CodeParams } from './index';
import { arrangements, fits } from './index';

/** Short clue text for the board (the narration says it in full). */
const short = (place: number, wrong: number) => {
  if (!place && !wrong) return 'none right';
  const a = place ? `${place} in place` : '';
  const b = wrong ? `${wrong} wrong place` : '';
  return [a, b].filter(Boolean).join(' + ');
};

export const CodebreakBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as CodeParams;
  const t = useReveal(timeline);
  const n = p.clues.length;
  // alive[k][pos] = symbols still possible at pos once the first k clues are applied.
  const alive = React.useMemo(() => {
    let pool = arrangements(p.alphabet, p.length);
    const out: Set<string>[][] = [];
    const snap = () => out.push(Array.from({ length: p.length }, (_, i) => new Set(pool.map((c) => c[i]))));
    snap();
    for (const c of p.clues) { pool = pool.filter((x) => fits(c, x)); snap(); }
    return out;
  }, [p]);

  const stageF = t * (n + 1); // 0..n+1: clue k works while stageF in [k, k+1); the last stage crowns the answer
  const cur = Math.min(n, Math.floor(stageF));
  const within = stageF - Math.floor(stageF);
  const chip = Math.min(76, 820 / p.alphabet.length - 6);
  const rowH = 74;
  const gridY = 20 + n * rowH + 40;
  const W = 900, H = gridY + p.length * (chip + 12) + 20;
  const gb = 64; // guess box

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.03 }}>
      <svg width={size} height={size * (H / W)} viewBox={`0 0 ${W} ${H}`} style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {p.clues.map((c, k) => {
          const active = t > 0 && cur === k;
          const y = 20 + k * rowH;
          return (
            <g key={k} opacity={t > 0 && cur > k ? 0.55 : 1}>
              <rect x={20} y={y - 4} width={W - 40} height={rowH - 8} rx={12} fill="none" stroke={active ? theme.accent : 'transparent'} strokeWidth={4} />
              {[...c.guess].map((ch, i) => (
                <g key={i}>
                  <rect x={36 + i * (gb + 8)} y={y} width={gb} height={rowH - 16} rx={10} fill={theme.bg} stroke={theme.line} strokeWidth={3} />
                  <text x={36 + i * (gb + 8) + gb / 2} y={y + 45} textAnchor="middle" fontSize={44} fontWeight={900} fill={theme.text} fontFamily={theme.font}>{ch}</text>
                </g>
              ))}
              <text x={36 + p.length * (gb + 8) + 24} y={y + 43} fontSize={38} fontWeight={800} fill={c.place || c.wrong ? theme.accent : theme.dim} fontFamily={theme.font}>{short(c.place, c.wrong)}</text>
            </g>
          );
        })}
        {Array.from({ length: p.length }, (_, i) => (
          <g key={i}>
            <text x={34} y={gridY + i * (chip + 12) + chip * 0.68} fontSize={34} fontWeight={800} fill={theme.dim} fontFamily={theme.font}>{i + 1}</text>
            {[...p.alphabet].map((ch, j) => {
              const before = alive[Math.min(cur, n)][i].has(ch);
              const next = alive[Math.min(cur + 1, n)][i].has(ch);
              const finalStage = t > 0 && cur >= n;
              // Fade out during the second half of this clue's stage if the clue rules it out.
              const gone = t === 0 ? 0 : cur >= n ? (before ? 0 : 1) : before && !next ? seg(within, 0.2, 0.7) : before ? 0 : 1;
              const win = finalStage && before && p.code[i] === ch;
              const x = 80 + j * (chip + 6);
              const y = gridY + i * (chip + 12);
              const hot = t > 0 && cur < n && before && !next;
              return (
                <g key={j}>
                  <rect x={x} y={y} width={chip} height={chip} rx={12} fill={win ? theme.good : hot ? '#7f1d1d' : theme.bg} opacity={1 - 0.65 * gone} stroke={win ? theme.good : theme.line} strokeWidth={3} />
                  <text x={x + chip / 2} y={y + chip * 0.69} textAnchor="middle" fontSize={chip * 0.6} fontWeight={900} fill={win ? theme.bg : theme.text} opacity={1 - 0.7 * gone} fontFamily={theme.font}>{ch}</text>
                  {gone > 0.5 && <path d={`M${x + 10} ${y + 10} L${x + chip - 10} ${y + chip - 10}`} stroke="#ef4444" strokeWidth={6} strokeLinecap="round" />}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
