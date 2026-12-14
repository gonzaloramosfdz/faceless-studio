import React from 'react';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { seg, useReveal } from '../../visuals/progress';
import type { ChessParams, Kind } from './index';
import { parse } from './index';

const LIGHT = '#e8dcc0', DARK = '#6b8f71';

/** Piece shapes drawn on a 0..100 square. Original shapes, no font or image. */
const Glyph: React.FC<{ kind: Kind; white: boolean }> = ({ kind, white }) => {
  const fill = white ? '#f8f5ee' : '#262033';
  const stroke = white ? '#2a2438' : '#e6e0f5';
  const sw = 4;
  const base = <rect x={22} y={80} width={56} height={9} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />;
  const c = { fill, stroke, strokeWidth: sw, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'P':
      return <g>{base}<path d="M34 80 Q38 55 50 50 Q62 55 66 80 Z" {...c} /><circle cx={50} cy={36} r={13} {...c} /></g>;
    case 'R':
      return <g>{base}<path d="M30 80 L34 36 L66 36 L70 80 Z" {...c} /><path d="M28 36 L28 18 L38 18 L38 25 L45 25 L45 18 L55 18 L55 25 L62 25 L62 18 L72 18 L72 36 Z" {...c} /></g>;
    case 'N':
      return <g>{base}<path d="M30 80 Q32 52 46 42 L34 38 L40 20 Q58 12 68 34 Q72 56 70 80 Z" {...c} /><circle cx={50} cy={30} r={2.6} fill={stroke} /></g>;
    case 'B':
      return <g>{base}<path d="M33 80 Q36 58 50 44 Q64 58 67 80 Z" {...c} /><ellipse cx={50} cy={30} rx={12} ry={17} {...c} /><path d="M44 24 L56 36" stroke={stroke} strokeWidth={3.5} /><circle cx={50} cy={10} r={4.5} {...c} /></g>;
    case 'Q':
      return <g>{base}<path d="M30 80 L22 30 L38 52 L50 24 L62 52 L78 30 L70 80 Z" {...c} />{[22, 38, 50, 62, 78].map((x, i) => <circle key={i} cx={x} cy={[26, 18, 14, 18, 26][i]} r={5} {...c} />)}</g>;
    default:
      return <g>{base}<path d="M32 80 Q30 54 44 46 L56 46 Q70 54 68 80 Z" {...c} /><rect x={44} y={28} width={12} height={20} rx={2} {...c} /><path d="M50 8 L50 30 M41 17 L59 17" stroke={stroke} strokeWidth={9} strokeLinecap="round" /><path d="M50 8 L50 30 M41 17 L59 17" stroke={fill} strokeWidth={4.5} strokeLinecap="round" /></g>;
  }
};

export const ChessBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as ChessParams;
  const t = useReveal(timeline);
  const cells = parse(p.pieces);
  const travel = seg(t, 0.1, 0.5);
  const result = seg(t, 0.55, 0.8);
  const replyT = seg(t, 0.7, 1);
  const { from, to } = p.answerMove;
  const pos = (s: number) => ({ x: (s % 8) * 100, y: (7 - Math.floor(s / 8)) * 100 });
  const mate = p.variant !== 'not-mate';
  const f = pos(from), g = pos(to);

  const sprites: React.ReactNode[] = [];
  cells.forEach((c, s) => {
    if (!c) return;
    let { x, y } = pos(s);
    let o = 1;
    if (s === from) { x += (g.x - f.x) * travel; y += (g.y - f.y) * travel; }
    if (s === to) o = 1 - seg(t, 0.35, 0.5);
    if (s === from && p.reply && p.reply.to === to) o = 1 - replyT;
    if (p.reply && s === p.reply.from) {
      const rt = pos(p.reply.to);
      x += (rt.x - x) * replyT; y += (rt.y - y) * replyT;
    }
    sprites.push(<g key={s} transform={`translate(${x} ${y})`} opacity={o}><Glyph kind={c[1] as Kind} white={c[0] === 'w'} /></g>);
  });
  // Re-order so the moving piece draws on top.
  sprites.sort((a, b) => Number((a as any).key === String(from)) - Number((b as any).key === String(from)));

  const kp = pos(p.kingSq);
  const files = 'abcdefgh';
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.035 }}>
      <svg width={size} height={size * 1.0} viewBox="-30 -10 860 850" style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {Array.from({ length: 64 }, (_, s) => {
          const { x, y } = pos(s);
          return <rect key={s} x={x} y={y} width={100} height={100} fill={(s % 8 + Math.floor(s / 8)) % 2 === 0 ? DARK : LIGHT} />;
        })}
        {files.split('').map((ch, i) => <text key={ch} x={i * 100 + 50} y={825} fill={theme.dim} fontSize={30} fontWeight={800} textAnchor="middle" fontFamily={theme.font}>{ch}</text>)}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <text key={i} x={-14} y={(7 - i) * 100 + 62} fill={theme.dim} fontSize={30} fontWeight={800} textAnchor="middle" fontFamily={theme.font}>{i + 1}</text>)}
        {t > 0 && <rect x={f.x} y={f.y} width={100} height={100} fill={theme.accent} opacity={0.45} />}
        {t > 0 && <rect x={g.x} y={g.y} width={100} height={100} fill={theme.accent} opacity={0.55 * seg(t, 0, 0.2)} />}
        {mate && result > 0 && <rect x={kp.x} y={kp.y} width={100} height={100} fill="#ef4444" opacity={0.75 * result} />}
        {!mate && p.reply && replyT > 0 && <rect x={pos(p.reply.to).x} y={pos(p.reply.to).y} width={100} height={100} fill={theme.good} opacity={0.5 * replyT} />}
        {sprites}
        {mate && result > 0.6 && (
          <text x={400} y={420} textAnchor="middle" fill="#fff" stroke="#b91c1c" strokeWidth={8} paintOrder="stroke" fontSize={120} fontWeight={900} fontFamily={theme.font} opacity={seg(result, 0.6, 1)}>MATE</text>
        )}
        {!mate && result > 0.6 && (
          <text x={400} y={420} textAnchor="middle" fill="#fff" stroke="#15803d" strokeWidth={8} paintOrder="stroke" fontSize={96} fontWeight={900} fontFamily={theme.font} opacity={seg(result, 0.6, 1)}>{p.reply ? 'NOT MATE' : 'STALEMATE'}</text>
        )}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
