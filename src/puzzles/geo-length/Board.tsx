import React from 'react';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { byId, bounds, centre, fmtLatShort, plate, project, extent } from '../geo-data';
import { Label, ease } from '../geo-data/parts';
import type { GeoLengthParams } from './index';

export const GeoLengthBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as GeoLengthParams;
  const sim = ease(useSimTime(timeline, 1));
  const W = size, H = size * 0.7;
  const cs = p.ids.map((id) => byId[id]);
  const padL = 70, top = 24, bottom = 54;
  const lo = Math.floor(Math.min(...cs.map((c) => c.lat[0])) / 5) * 5 - 2;
  const hi = Math.ceil(Math.max(...cs.map((c) => c.lat[1])) / 5) * 5 + 2;
  const colW = (W - padL) / cs.length;
  // Degrees of latitude to pixels, limited by height and by the widest country.
  const widths = cs.map((c) => { const b = bounds(c); return (b.e - b.w) * Math.cos((((c.lat[0] + c.lat[1]) / 2) * Math.PI) / 180); });
  const pxDeg = Math.min((H - top - bottom) / (hi - lo), (colW * 0.9) / Math.max(...widths));
  const y = (lat: number) => top + (hi - lat) * pxDeg;
  const sweep = lo + sim * (hi - lo);
  const grid: number[] = [];
  for (let g = Math.ceil(lo / 10) * 10; g <= hi; g += 10) grid.push(g);
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <svg width={W} height={H}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={padL - 8} x2={W} y1={y(g)} y2={y(g)} stroke={theme.line} strokeWidth={2} strokeDasharray="6 8" />
            <Label x={padL - 14} y={y(g) + 8} text={`${Math.abs(g)}°${g === 0 ? '' : g > 0 ? 'N' : 'S'}`} color={theme.dim} size={24} anchor="end" />
          </g>
        ))}
        <line x1={padL - 8} x2={W} y1={y(sweep)} y2={y(sweep)} stroke={theme.text} strokeWidth={3} opacity={0.8} />
        {cs.map((c, i) => {
          const k = centre(c);
          const proj = plate(k.lon, (c.lat[0] + c.lat[1]) / 2);
          const rings = project(c, proj);
          const e = extent(rings);
          const ox = padL + colW * i + colW / 2 - ((e.x0 + e.x1) / 2) * (pxDeg / 111.195);
          const k2 = pxDeg / 111.195;
          const d = rings.map((r) => 'M' + r.map(([x, yy]) => `${(x * k2 + ox).toFixed(1)},${(top + (hi * 111.195 + yy) * k2).toFixed(1)}`).join('L') + 'Z').join('');
          const cut = Math.min(sweep, c.lat[1]);
          const reached = sweep >= c.lat[0];
          const bx = padL + colW * i + colW * (cs.length === 1 ? 0.12 : 0.06);
          return (
            <g key={c.id}>
              <path d={d} fill={COLORS[i]} fillOpacity={0.55} stroke={theme.bg} strokeWidth={2} fillRule="evenodd" />
              {reached && <line x1={bx} x2={bx} y1={y(c.lat[0])} y2={y(cut)} stroke={COLORS[i]} strokeWidth={10} strokeLinecap="round" />}
              {sweep >= c.lat[1] && <line x1={bx - 14} x2={ox + colW * 0.45} y1={y(c.lat[1])} y2={y(c.lat[1])} stroke={COLORS[i]} strokeWidth={3} strokeDasharray="4 6" />}
              {sweep >= c.lat[1] && <Label x={bx + 8} y={y(c.lat[1]) - 8} text={fmtLatShort(c.lat[1])} color={COLORS[i]} size={26} anchor="start" />}
              {sweep >= c.lat[0] + 0.01 && <Label x={bx + 8} y={y(c.lat[0]) + 28} text={fmtLatShort(c.lat[0])} color={COLORS[i]} size={26} anchor="start" />}
              <Label x={padL + colW * i + colW / 2} y={H - 12} text={c.name} color={COLORS[i]} size={W * 0.05} />
            </g>
          );
        })}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
