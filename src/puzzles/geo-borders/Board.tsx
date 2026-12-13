import React from 'react';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { byId, centre, extent, laea, neighbours, project, type Country } from '../geo-data';
import { Label, ease } from '../geo-data/parts';
import type { GeoBordersParams } from './index';

type Item = { c: Country; color: string; opacity: number; on: boolean };

/** One map panel: the projection is centred on the focus countries and clipped to the panel. */
const Panel: React.FC<{ id: string; x: number; y: number; w: number; h: number; focus: Country[]; items: Item[]; title?: string; count?: number; color: string; fs: number }> = ({ id, x, y, w, h, focus, items, title, count, color, fs }) => {
  const cs = focus.map(centre);
  const lon0 = cs.reduce((a, c) => a + c.lon, 0) / cs.length, lat0 = cs.reduce((a, c) => a + c.lat, 0) / cs.length;
  const proj = laea(lon0, lat0);
  const fr = focus.flatMap((c) => project(c, proj));
  const e = extent(fr);
  const mapH = h - fs * 2.4;
  const s = Math.min(w / (e.x1 - e.x0), mapH / (e.y1 - e.y0)) * 0.6;
  const ox = w / 2 - ((e.x0 + e.x1) / 2) * s, oy = mapH / 2 - ((e.y0 + e.y1) / 2) * s;
  return (
    <g transform={`translate(${x},${y})`}>
      <clipPath id={`clip-${id}`}><rect x={0} y={0} width={w} height={mapH} rx={14} /></clipPath>
      <rect x={0} y={0} width={w} height={mapH} rx={14} fill={theme.panel} />
      <g clipPath={`url(#clip-${id})`}>
        {items.map(({ c, color: col, opacity, on }) => (
          <path
            key={c.id}
            d={project(c, proj).map((r) => 'M' + r.map(([px, py]) => `${(px * s + ox).toFixed(1)},${(py * s + oy).toFixed(1)}`).join('L') + 'Z').join('')}
            fill={on ? col : theme.line}
            fillOpacity={on ? opacity : 0.55}
            stroke={theme.bg}
            strokeWidth={on ? 2.5 : 1.5}
            fillRule="evenodd"
          />
        ))}
      </g>
      {title && <Label x={w / 2} y={mapH + fs * 1.0} text={title} color={color} size={fs} />}
      {count !== undefined && <Label x={w / 2} y={mapH + fs * 2.1} text={`${count} neighbour${count === 1 ? '' : 's'}`} color={theme.text} size={fs * 0.9} />}
    </g>
  );
};

export const GeoBordersBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as GeoBordersParams;
  const sim = ease(useSimTime(timeline, 1));
  const W = size, H = size * 0.7;
  const cs = p.ids.map((id) => byId[id]);

  let body: React.ReactNode;
  if (p.variant === 'shared') {
    const [a, b] = cs, c = byId[p.answerId!];
    const lit = sim > 0.5;
    body = (
      <Panel
        id="shared" x={0} y={0} w={W} h={H} focus={[a, b]} fs={W * 0.05} color={theme.text}
        title={`${a.name} + ${b.name}`}
        items={[
          ...neighbours(a).filter((n) => n.id !== c.id).map((n) => ({ c: n, color: theme.line, opacity: 0.55, on: false })),
          { c: c, color: theme.good, opacity: lit ? 0.9 : 0.35, on: lit },
          { c: a, color: COLORS[0], opacity: 1, on: true },
          { c: b, color: COLORS[1], opacity: 1, on: true },
        ]}
      />
    );
  } else {
    const gap = 14;
    const pw = (W - gap * (cs.length - 1)) / cs.length;
    body = cs.map((c, i) => {
      const nb = neighbours(c);
      const k = Math.floor(sim * (nb.length + 0.999));
      return (
        <Panel
          key={c.id} id={`p${i}`} x={i * (pw + gap)} y={0} w={pw} h={H}
          focus={[c]} fs={cs.length === 1 ? W * 0.06 : cs.length === 2 ? W * 0.05 : W * 0.04} color={COLORS[i]}
          title={cs.length === 1 && p.variant === 'count' ? c.name : c.name}
          count={k}
          items={[...nb.map((n, j) => ({ c: n, color: COLORS[i], opacity: 0.6, on: j < k })), { c, color: COLORS[i], opacity: 1, on: true }]}
        />
      );
    });
  }
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <svg width={W} height={H}>{body}</svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
