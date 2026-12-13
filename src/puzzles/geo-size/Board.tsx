import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { byId, fmtAreaShort, laea, mercator, centre, type Country } from '../geo-data';
import { Label, Shape, ease, extentSize, place, ringsToPath } from '../geo-data/parts';
import type { GeoSizeParams } from './index';

export const GeoSizeBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as GeoSizeParams;
  const frame = useCurrentFrame();
  const sim = useSimTime(timeline, 1);
  const W = size;
  const H = size * 0.66;
  const [a, b] = [byId[p.ids[0]], byId[p.ids[1]]];

  const body = p.variant === 'trap' ? <Trap a={a} b={b} W={W} H={H} m={ease(sim)} showAreas={frame >= timeline.reveals[1]} /> : <Fits small={a} big={b} n={p.n!} W={W} H={H} sim={sim} />;
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <svg width={W} height={H}>{body}</svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};

const Trap: React.FC<{ a: Country; b: Country; W: number; H: number; m: number; showAreas: boolean }> = ({ a, b, W, H, m, showAreas }) => {
  const pw = W / 2 - 8, ph = H - 140;
  const cs = [a, b];
  const flat = cs.map((c) => place(c, mercator));
  const tru = cs.map((c) => { const k = centre(c); return place(c, laea(k.lon, k.lat)); });
  const fit = (pl: ReturnType<typeof place>[]) => Math.min(...pl.map((q) => { const s = extentSize(q.rings); return Math.min(pw / s.w, ph / s.h); })) * 0.92;
  const sf = fit(flat), st = fit(tru);
  return (
    <>
      <Label x={W / 2} y={50} text={m < 0.5 ? 'Flat world map' : 'True size'} color={theme.dim} size={W * 0.05} />
      {cs.map((c, i) => {
        const ox = pw / 2 + i * (pw + 16) + 0, oy = 84 + ph / 2;
        const f = flat[i], t = tru[i];
        const d = ringsToPath(f.rings.map((r, ri) => r.map(([x, y], k) => { const [x2, y2] = t.rings[ri][k]; return [((x - f.cx) * sf) * (1 - m) + ((x2 - t.cx) * st) * m, ((y - f.cy) * sf) * (1 - m) + ((y2 - t.cy) * st) * m]; })), (x, y) => [x + ox, y + oy]);
        return (
          <g key={c.id}>
            <Shape d={d} fill={COLORS[i]} />
            <Label x={ox} y={H - 52} text={c.name} color={COLORS[i]} size={W * 0.052} />
            <Label x={ox} y={H - 8} text={fmtAreaShort(c.area)} color={theme.text} size={W * 0.052} opacity={showAreas && m > 0.9 ? 1 : 0} />
          </g>
        );
      })}
    </>
  );
};

const Fits: React.FC<{ small: Country; big: Country; n: number; W: number; H: number; sim: number }> = ({ small, big, n, W, H, sim }) => {
  const kb = centre(big), ks = centre(small);
  const B = place(big, laea(kb.lon, kb.lat));
  const S = place(small, laea(ks.lon, ks.lat));
  const bw = W * 0.5, bh = H * 0.8;
  const sb = Math.min(bw / extentSize(B.rings).w, bh / extentSize(B.rings).h) * 0.95;
  const cols = Math.min(6, Math.ceil(Math.sqrt(n * 1.1)));
  const rows = Math.ceil(n / cols);
  const cell = Math.min((W * 0.44) / cols, (H * 0.7) / rows);
  const ss = Math.min((cell * 0.82) / extentSize(S.rings).w, (cell * 0.82) / extentSize(S.rings).h);
  const shown = Math.min(n, Math.floor(ease(sim) * (n + 0.999)));
  const gx = W * 0.54, gy = 20;
  return (
    <>
      <path d={ringsToPath(B.rings, (x, y) => [(x - B.cx) * sb + bw / 2, (y - B.cy) * sb + H * 0.45])} fill={COLORS[1]} stroke={theme.bg} strokeWidth={2} fillRule="evenodd" />
      <Label x={bw / 2} y={H - 12} text={big.name} color={COLORS[1]} size={W * 0.052} />
      {Array.from({ length: shown }, (_, i) => {
        const cx = gx + (i % cols) * cell + cell / 2, cy = gy + Math.floor(i / cols) * cell + cell / 2;
        return <path key={i} d={ringsToPath(S.rings, (x, y) => [(x - S.cx) * ss + cx, (y - S.cy) * ss + cy])} fill={COLORS[0]} stroke={theme.bg} strokeWidth={1} fillRule="evenodd" />;
      })}
      <Label x={gx + (cell * cols) / 2} y={H - 50} text={`× ${shown}`} color={COLORS[0]} size={W * 0.09} />
      <Label x={gx + (cell * cols) / 2} y={H - 8} text={small.name} color={COLORS[0]} size={W * 0.045} />
    </>
  );
};
