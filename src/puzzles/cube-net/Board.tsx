import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact, useSimTime } from '../../visuals/quiz';
import { COLOURS, type CubeNetParams, type NetShape } from './index';
import { viewNet } from './fold';

const NEUTRAL = '#4a5aa0';
const BAD = '#ff4d5e';

const starPts = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');

const NetFlat: React.FC<{
  net: NetShape;
  x: number;
  y: number;
  cell: number;
  colours: (i: number) => string;
  star: number;
  ring: number[];
  showBad: boolean;
}> = ({ net, x, y, cell, colours, star, ring, showBad }) => (
  <g>
    {net.cells.map(([cx, cy], i) => {
      const L = x + cx * cell, T = y + cy * cell;
      const bad = showBad && net.bad.includes(i);
      return (
        <g key={i}>
          <rect x={L + 2} y={T + 2} width={cell - 4} height={cell - 4} rx={cell * 0.1} fill={colours(i)} stroke={bad ? BAD : theme.bg} strokeWidth={bad ? 6 : 2} />
          {i === star && <polygon points={starPts(L + cell / 2, T + cell / 2 + cell * 0.03, cell * 0.36)} fill="#fff" stroke={theme.bg} strokeWidth={2} strokeLinejoin="round" />}
          {ring.includes(i) && <rect x={L - 1} y={T - 1} width={cell + 2} height={cell + 2} rx={cell * 0.14} fill="none" stroke="#fff" strokeWidth={5} />}
        </g>
      );
    })}
  </g>
);

export const CubeNetBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const frame = useCurrentFrame();
  const p = puzzle.params as CubeNetParams;
  const W = size;
  const H = size * 0.95;
  const opp = p.variant === 'opposite';
  const t = useSimTime(timeline, 1);
  const answered = frame >= timeline.reveals[1];
  const f = interpolate(t, [0.05, 0.85], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ease = f * f * (3 - 2 * f);

  const topH = opp ? H * 0.36 : H * 0.36;
  const target = p.nets[p.target];
  const faceColour = (i: number) => (opp ? COLOURS[p.cellColours[i]] : COLOURS[target.faces[i]]);

  // Folding canvas
  const cw = W;
  const ch = H - topH - 8;
  const view = viewNet(target.cells, ease, { pitch: 0.2 + ease * 0.45, yaw: -ease * 0.65 });
  const all = view.flatMap((v) => v.poly);
  const minX = Math.min(...all.map((q) => q[0])), maxX = Math.max(...all.map((q) => q[0]));
  const minY = Math.min(...all.map((q) => q[1])), maxY = Math.max(...all.map((q) => q[1]));
  const k = Math.min((cw * 0.9) / (maxX - minX), (ch * 0.9) / (maxY - minY), cw / 3.4);
  const ox = cw / 2 - ((minX + maxX) / 2) * k;
  const oy = ch / 2 - ((minY + maxY) / 2) * k;
  const px = (q: [number, number]) => `${ox + q[0] * k},${oy + q[1] * k}`;
  const showFold = opp || t > 0;

  const netCells = (n: NetShape) => [Math.max(...n.cells.map((c) => c[0])) + 1, Math.max(...n.cells.map((c) => c[1])) + 1];

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <svg width={W} height={H}>
        {/* the flat patterns */}
        {opp ? (
          (() => {
            const net = p.nets[0];
            const [nw, nh] = netCells(net);
            const cell = Math.min((W * 0.9) / nw, (topH - 8) / nh, 92);
            return (
              <NetFlat
                net={net}
                x={(W - nw * cell) / 2}
                y={(topH - nh * cell) / 2}
                cell={cell}
                colours={faceColour}
                star={p.starCell}
                ring={answered ? [p.starCell, p.oppositeCell] : []}
                showBad={false}
              />
            );
          })()
        ) : (
          p.nets.map((net, i) => {
            const pw = W / 3;
            const [nw, nh] = netCells(net);
            const cell = Math.min((pw - 10) / nw, (topH - 100) / nh);
            const ok = answered && ((p.variant === 'which-net') === net.valid);
            const mark = answered ? (net.valid ? theme.good : BAD) : theme.dim;
            return (
              <g key={i}>
                <text x={pw * i + pw / 2} y={36} textAnchor="middle" fontFamily={theme.font} fontWeight={900} fontSize={40} fill={ok && p.target === i ? theme.good : theme.accent}>
                  {'ABC'[i]}
                </text>
                <NetFlat
                  net={net}
                  x={pw * i + (pw - nw * cell) / 2}
                  y={52 + (topH - 100 - nh * cell) / 2}
                  cell={cell}
                  colours={(c) => (answered ? COLOURS[net.faces[c]] : NEUTRAL)}
                  star={-1}
                  ring={[]}
                  showBad={answered}
                />
                {answered && (
                  <text x={pw * i + pw / 2} y={topH - 14} textAnchor="middle" fontFamily={theme.font} fontWeight={900} fontSize={34} fill={mark}>
                    {net.valid ? 'cube' : 'overlap'}
                  </text>
                )}
              </g>
            );
          })
        )}
        <line x1={W * 0.1} x2={W * 0.9} y1={topH + 14} y2={topH + 14} stroke={theme.line} strokeWidth={3} strokeDasharray="2 12" strokeLinecap="round" />
        <g transform={`translate(0 ${topH + 8})`}>
          {showFold ? (
            view.map((v) => {
              const col = faceColour(v.index);
              const hot = answered && !opp && target.bad.includes(v.index);
              const [cx0, cy0] = v.poly[0];
              const base = v.poly;
              // star: bilinear point inside the star square
              const bil = (a: number, b: number): [number, number] => [
                base[0][0] + (base[1][0] - base[0][0]) * a + (base[3][0] - base[0][0]) * b,
                base[0][1] + (base[1][1] - base[0][1]) * a + (base[3][1] - base[0][1]) * b,
              ];
              void cx0; void cy0;
              return (
                <g key={v.index}>
                  <polygon points={v.poly.map(px).join(' ')} fill={col} stroke={hot ? BAD : theme.bg} strokeWidth={hot ? 7 : 3} strokeLinejoin="round" />
                  <polygon points={v.poly.map(px).join(' ')} fill="#000" opacity={1 - v.shade} />
                  {opp && v.index === p.starCell && (
                    <polygon
                      points={Array.from({ length: 10 }, (_, i) => {
                        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
                        const rr = i % 2 ? 0.15 : 0.36;
                        return px(bil(0.5 + rr * Math.cos(ang), 0.52 + rr * Math.sin(ang)));
                      }).join(' ')}
                      fill="#fff"
                      stroke={theme.bg}
                      strokeWidth={2}
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              );
            })
          ) : (
            <text x={cw / 2} y={ch / 2 + 50} textAnchor="middle" fontFamily={theme.font} fontWeight={900} fontSize={170} fill={theme.line}>
              ?
            </text>
          )}
        </g>
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
