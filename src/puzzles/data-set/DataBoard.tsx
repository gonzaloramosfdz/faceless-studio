// Shared board for the data families: animated bars (rank) or lines over years (growth, cross), drawn in plain SVG.
import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { SOURCE_LINE, SPEC, type DataParams } from './index';

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten. */
function ticks(lo: number, hi: number, want = 4): number[] {
  const raw = (hi - lo) / want;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
  return out;
}

const Bars: React.FC<{ p: DataParams; W: number; H: number; prog: number }> = ({ p, W, H, prog }) => {
  const vals = p.entries.map((e) => e.values[0]);
  const max = Math.max(...vals);
  const rowH = H / p.entries.length;
  const barX = W * 0.04;
  const barW = W * 0.92;
  const done = prog >= 0.999;
  return (
    <svg width={W} height={H}>
      {p.entries.map((e, i) => {
        const y = i * rowH;
        const w = (e.values[0] / max) * barW * 0.8 * prog;
        return (
          <g key={e.iso}>
            <text x={barX} y={y + rowH * 0.36} fill={COLORS[i]} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.068}>
              {e.name}
            </text>
            <rect x={barX} y={y + rowH * 0.46} width={Math.max(w, 2)} height={rowH * 0.36} rx={10} fill={COLORS[i]} />
            {done && (
              <text x={barX + w + W * 0.02} y={y + rowH * 0.46 + rowH * 0.27} fill={theme.text} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.062}>
                {e.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

const Lines: React.FC<{ p: DataParams; W: number; H: number; prog: number }> = ({ p, W, H, prog }) => {
  const left = W * 0.17;
  const right = W * 0.3;
  const top = H * 0.04;
  const bottom = H * 0.12;
  const pw = W - left - right;
  const ph = H - top - bottom;
  const n = p.entries[0].values.length;
  const all = p.entries.flatMap((e) => e.values);
  const lo = p.plot === 'index' ? Math.min(...all, 100) * 0.95 : p.axisMin;
  const hi = Math.max(...all) * 1.05;
  const x = (k: number) => left + (k / (n - 1)) * pw;
  const y = (v: number) => top + ph - ((v - lo) / (hi - lo)) * ph;
  const upto = prog * (n - 1);
  const fmtTick = (v: number) => (p.plot === 'index' ? String(Math.round(v)) : SPEC[p.indicator].fmt(v).screen.replace(/\.0+(?=\D|$)/, ''));
  const done = prog >= 0.999;
  const fs = W * 0.05;
  // End labels, pushed apart so they never overlap.
  const ends = p.entries.map((e, i) => ({ i, y: y(e.values[n - 1]) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < fs * 1.15) ends[k].y = ends[k - 1].y + fs * 1.15;
  const labelY = new Map(ends.map((e) => [e.i, e.y]));
  return (
    <svg width={W} height={H}>
      {ticks(lo, hi).map((t) => (
        <g key={t}>
          <line x1={left} x2={left + pw} y1={y(t)} y2={y(t)} stroke={theme.line} strokeWidth={2} />
          <text x={left - 10} y={y(t) + fs * 0.35} fill={theme.dim} fontFamily={theme.font} fontWeight={700} fontSize={fs * 0.8} textAnchor="end">
            {fmtTick(t)}
          </text>
        </g>
      ))}
      {[0, (n - 1) / 2, n - 1].map((k, j) => (
        <text key={j} x={x(k)} y={H - bottom * 0.25} fill={theme.dim} fontFamily={theme.font} fontWeight={700} fontSize={fs * 0.85} textAnchor={j === 0 ? 'start' : j === 2 ? 'end' : 'middle'}>
          {Math.round(p.year0 + k)}
        </text>
      ))}
      {p.entries.map((e, i) => {
        const pts: [number, number][] = [];
        for (let k = 0; k <= Math.floor(upto); k++) pts.push([x(k), y(e.values[k])]);
        const f = upto - Math.floor(upto);
        if (f > 0 && Math.floor(upto) < n - 1) {
          const k = Math.floor(upto);
          pts.push([x(k + f), y(e.values[k] + (e.values[k + 1] - e.values[k]) * f)]);
        }
        const tip = pts[pts.length - 1];
        return (
          <g key={e.iso}>
            <polyline points={pts.map((q) => q.join(',')).join(' ')} fill="none" stroke={COLORS[i]} strokeWidth={W * 0.012} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={tip[0]} cy={tip[1]} r={W * 0.02} fill={COLORS[i]} />
            {done && (
              <text x={x(n - 1) + 14} y={labelY.get(i)! + fs * 0.35} fill={COLORS[i]} fontFamily={theme.font} fontWeight={800} fontSize={fs}>
                {e.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const DataBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as DataParams;
  const W = size;
  const prog = useSimTime(timeline, 1);
  useCurrentFrame();
  const sub = p.kind === 'growth' && p.plot === 'index' ? `${p.title}, ${p.year0} = 100` : p.year0 === p.year1 ? `${p.title}, ${p.year1}` : `${p.title}, ${p.year0} to ${p.year1}`;
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <div style={{ fontFamily: theme.font, fontWeight: 800, fontSize: size * 0.06, color: theme.dim }}>{sub}</div>
      <div style={{ display: 'flex', gap: size * 0.04, flexWrap: 'wrap', justifyContent: 'center' }}>
        {p.kind !== 'rank' &&
          p.entries.map((e, i) => (
            <div key={e.iso} style={{ fontFamily: theme.font, fontWeight: 800, fontSize: size * 0.056, color: COLORS[i] }}>
              {e.name}
            </div>
          ))}
      </div>
      {p.kind === 'rank' ? <Bars p={p} W={W} H={size * 0.62} prog={prog} /> : <Lines p={p} W={W} H={size * 0.6} prog={prog} />}
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
      <div style={{ fontFamily: theme.font, fontWeight: 600, fontSize: size * 0.03, color: theme.dim }}>{SOURCE_LINE}</div>
    </div>
  );
};
