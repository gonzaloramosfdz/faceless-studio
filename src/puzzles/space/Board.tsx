import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { BarChart, SourceTag } from '../BarChart';
import { byName, fmtTime, type SpaceParams } from './index';

/** Bar fractions: linear, or log when the values span more than 6x (then a note says so). */
export function fractions(values: number[]) {
  const mx = Math.max(...values), mn = Math.min(...values);
  if (mx / mn <= 6) return { fr: values.map((v) => v / mx), log: false };
  const lo = Math.log(mn / 2);
  return { fr: values.map((v) => (Math.log(v) - lo) / (Math.log(mx) - lo)), log: true };
}

const FitScale: React.FC<{ p: SpaceParams; t: number; W: number }> = ({ p, t, W }) => {
  const ratio = p.ratio!;
  const pad = 20;
  const bigW = W - pad * 2;
  const d = bigW / ratio;
  const shown = ratio * t;
  const cy = 190;
  const n = Math.ceil(ratio);
  return (
    <svg width={W} height={290}>
      <text x={W / 2} y={36} textAnchor="middle" fill={COLORS[0]} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.045}>
        {p.big} = {Math.round(byName(p.big!).diameterKm).toLocaleString('en-US')} km across
      </text>
      <line x1={pad} y1={62} x2={W - pad} y2={62} stroke={COLORS[0]} strokeWidth={6} strokeLinecap="round" />
      <line x1={pad} y1={50} x2={pad} y2={74} stroke={COLORS[0]} strokeWidth={6} />
      <line x1={W - pad} y1={50} x2={W - pad} y2={74} stroke={COLORS[0]} strokeWidth={6} />
      {Array.from({ length: n }, (_, i) => {
        const full = Math.max(0, Math.min(1, shown - i));
        if (full <= 0) return null;
        const id = `c${i}`;
        return (
          <g key={i}>
            <clipPath id={id}>
              <rect x={pad + i * d} y={cy - d / 2 - 2} width={d * full} height={d + 4} />
            </clipPath>
            <circle cx={pad + i * d + d / 2} cy={cy} r={d / 2 - 2} fill={COLORS[1]} clipPath={`url(#${id})`} />
          </g>
        );
      })}
      <text x={W / 2} y={cy + d / 2 + 52} textAnchor="middle" fill={theme.text} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.075}>
        {shown.toFixed(1)} {p.small === 'Moon' ? 'Moons' : `${p.small}s`}
      </text>
    </svg>
  );
};

const LightRay: React.FC<{ p: SpaceParams; t: number; W: number }> = ({ p, t, W }) => {
  const x0 = 80, x1 = W - 90, y = 120;
  const x = x0 + (x1 - x0) * t;
  const earth = byName('Earth').sunDistMKm! * 1e6;
  const ef = earth / p.distKm!;
  return (
    <svg width={W} height={250}>
      <line x1={x0} y1={y} x2={x1} y2={y} stroke={theme.line} strokeWidth={6} strokeLinecap="round" />
      <circle cx={x0} cy={y} r={34} fill="#ffb703" />
      <text x={x0} y={y + 64} textAnchor="middle" fill={theme.dim} fontFamily={theme.font} fontWeight={800} fontSize={30}>Sun</text>
      <circle cx={x1} cy={y} r={22} fill={COLORS[1]} />
      <text x={x1} y={y + 64} textAnchor="middle" fill={COLORS[1]} fontFamily={theme.font} fontWeight={800} fontSize={30}>{p.planet}</text>
      {ef < 0.95 && (
        <g>
          <line x1={x0 + (x1 - x0) * ef} y1={y - 16} x2={x0 + (x1 - x0) * ef} y2={y + 16} stroke={theme.dim} strokeWidth={4} />
          <text x={x0 + (x1 - x0) * ef + 10} y={y - 30} textAnchor="start" fill={theme.dim} fontFamily={theme.font} fontWeight={800} fontSize={26}>
            Earth {fmtTime(earth / 299792.458)}
          </text>
        </g>
      )}
      <circle cx={x} cy={y} r={14} fill={theme.accent} />
      <text x={W / 2} y={228} textAnchor="middle" fill={theme.accent} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.07} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {fmtTime(p.seconds! * t)}
      </text>
    </svg>
  );
};

export const SpaceBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as SpaceParams;
  const frame = useCurrentFrame();
  const t = useSimTime(timeline, 1);
  const done = frame >= timeline.reveals[1];
  let chart: React.ReactNode;
  if (p.variant === 'fit') chart = <FitScale p={p} t={t} W={size} />;
  else if (p.variant === 'light') chart = <LightRay p={p} t={t} W={size} />;
  else {
    const { fr, log } = fractions(p.rows.map((r) => r.value));
    const rows = p.rows.map((r, i) => ({ label: r.label, frac: fr[i], text: r.text, color: COLORS[i] }));
    chart = <BarChart rows={rows} t={t} W={size} win={puzzle.answerIndex} done={done} note={log ? 'bar lengths on a log scale' : p.variant === 'weigh' ? 'weight of a 60 kg person' : undefined} />;
  }
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      {chart}
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
      <SourceTag text={p.source} size={size} />
    </div>
  );
};
