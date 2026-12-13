import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { BarChart, SourceTag } from '../BarChart';
import { growth, money, type MoneyParams } from './index';

interface Curve {
  color: string;
  label: string;
  f: (x: number) => number;
  end: string;
}

/** Curves drawn from x = 0 to t * xMax, y from yMin to yMax. Dots show the current point. */
const Curves: React.FC<{ curves: Curve[]; t: number; W: number; xMax: number; yMin: number; yMax: number; xLabel: string; marks?: { x: number; y: number; text: string; color: string }[]; win?: number }> = ({ curves, t, W, xMax, yMin, yMax, xLabel, marks, win }) => {
  const H = W * 0.5;
  const L = 24, R = W * 0.3, T = 28, B = 52;
  const pw = W - L - R, ph = H - T - B;
  const px = (x: number) => L + (x / xMax) * pw;
  const py = (y: number) => T + ph - ((y - yMin) / (yMax - yMin)) * ph;
  const now = xMax * t;
  return (
    <svg width={W} height={H}>
      <line x1={L} y1={T + ph} x2={L + pw} y2={T + ph} stroke={theme.line} strokeWidth={4} />
      <line x1={L} y1={T} x2={L} y2={T + ph} stroke={theme.line} strokeWidth={4} />
      <text x={L + pw} y={H - 12} textAnchor="end" fill={theme.dim} fontFamily={theme.font} fontWeight={800} fontSize={30}>{xLabel}</text>
      {curves.map((c, i) => {
        const n = 60;
        const pts = Array.from({ length: n + 1 }, (_, k) => {
          const x = (now * k) / n;
          return `${px(x)},${py(c.f(x))}`;
        }).join(' ');
        const y = c.f(now);
        return (
          <g key={i} opacity={win !== undefined && win !== i ? 0.4 : 1}>
            <polyline points={pts} fill="none" stroke={c.color} strokeWidth={win === i ? 9 : 6} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={px(now)} cy={py(y)} r={9} fill={c.color} />
            <text x={px(now) + 16} y={py(y) + 10} fill={c.color} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.04}>{c.f(now) > 0 ? c.end : ''}</text>
          </g>
        );
      })}
      {marks?.map((m, i) => (
        <g key={i} opacity={now >= m.x ? 1 : 0}>
          <circle cx={px(m.x)} cy={py(m.y)} r={11} fill="none" stroke={m.color} strokeWidth={5} />
          <text x={px(m.x)} y={py(m.y) + (i === 0 ? -22 : 44)} textAnchor="middle" fill={m.color} fontFamily={theme.font} fontWeight={800} fontSize={W * 0.04}>{m.text}</text>
        </g>
      ))}
    </svg>
  );
};

export const MoneyBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as MoneyParams;
  const frame = useCurrentFrame();
  const t = useSimTime(timeline, 1);
  const done = frame >= timeline.reveals[1];
  let chart: React.ReactNode;
  if (p.variant === 'invest') {
    const plans = p.plans!;
    const yMax = Math.max(...plans.map((x) => x.final)) * 1.05;
    const curves = plans.map((pl, i) => ({ color: COLORS[i], label: pl.label, f: (x: number) => growth(pl.principal, pl.rate, x), end: money(growth(pl.principal, pl.rate, p.years! * t)) }));
    chart = <Curves curves={curves} t={t} W={size} xMax={p.years!} yMin={0} yMax={yMax} xLabel={`${p.years} years`} win={done ? puzzle.answerIndex : undefined} />;
  } else if (p.variant === 'double') {
    const r = p.rate!;
    const xMax = p.simple! * 1.04;
    const now = xMax * t;
    const curves = [
      { color: COLORS[1], label: 'compound', f: (x: number) => Math.pow(1 + r / 100, x), end: `${Math.pow(1 + r / 100, now).toFixed(2)}×` },
      { color: COLORS[2], label: 'simple', f: (x: number) => 1 + (r / 100) * x, end: `${(1 + (r / 100) * now).toFixed(2)}×` },
    ];
    chart = <Curves curves={curves} t={t} W={size} xMax={xMax} yMin={1} yMax={Math.pow(1 + r / 100, xMax) * 1.03} xLabel="years" marks={[{ x: p.exact!, y: 2, text: `${p.exact!.toFixed(1)} y`, color: COLORS[1] }, { x: p.simple!, y: 2, text: `${p.simple!.toFixed(1)} y`, color: COLORS[2] }]} />;
  } else {
    const steps = p.steps!;
    const mx = Math.max(...steps.map((s) => s.value));
    chart = <BarChart rows={steps.map((s, i) => ({ label: s.label, frac: s.value / mx, text: money(s.value), color: COLORS[i] }))} t={t} W={size} stagger win={2} done={done} />;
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
