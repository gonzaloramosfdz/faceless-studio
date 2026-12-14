import React from 'react';
import { useCurrentFrame } from 'remotion';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact } from '../../visuals/quiz';
import { seg, useReveal } from '../../visuals/progress';
import type { JugsParams } from './index';

const font = { fontFamily: theme.font, fontWeight: 800 } as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const WATER = '#38bdf8';
const COLORS = ['#fb923c', '#5eead4', '#f472b6', '#c4b5fd', '#a3e635'];

const Jugs: React.FC<{ p: JugsParams; t: number; done: boolean }> = ({ p, t, done }) => {
  const n = p.moves.length;
  const m = p.caps.length;
  const pos = Math.min(n - 1e-6, t * n);
  const k = Math.floor(pos);
  const u = seg(pos - k, 0, 0.8);
  const before = k === 0 ? p.start : p.moves[k - 1].state;
  const move = p.moves[k];
  const levels = before.map((v, i) => lerp(v, move.state[i], u));
  const active = t > 0 && u > 0 && u < 1;
  const maxCap = Math.max(...p.caps);
  const sc = 40 / maxCap;
  const base = 62;
  const w = m === 2 ? 22 : 17;
  const cx = (i: number) => (100 * (i + 1)) / (m + 1);
  const label =
    t <= 0 ? 'start' : `step ${k + 1} of ${n}: ${move.kind === 'fill' ? `fill the ${p.caps[move.from]}` : move.kind === 'empty' ? `empty the ${p.caps[move.from]}` : `pour ${p.caps[move.from]} into ${p.caps[move.to]}`}`;
  return (
    <svg viewBox="0 0 100 78" style={{ width: '100%', display: 'block' }}>
      <text x={50} y={8} textAnchor="middle" fill={theme.accent} fontSize={4.6} {...font}>{label}</text>
      <text x={50} y={14.5} textAnchor="middle" fill={theme.dim} fontSize={3.6} {...font}>goal: exactly {p.target} L in one jug</text>
      {p.caps.map((c, i) => {
        const lv = levels[i];
        const hit = done && Math.abs(lv - p.target) < 1e-6;
        const x = cx(i) - w / 2;
        return (
          <g key={i}>
            <rect x={x} y={base - lv * sc} width={w} height={lv * sc} fill={WATER} opacity={0.9} />
            <rect x={x} y={base - c * sc} width={w} height={c * sc} rx={1.5} fill="none" stroke={hit ? theme.good : theme.text} strokeWidth={hit ? 1.2 : 0.7} />
            {Array.from({ length: c - 1 }, (_, j) => (
              <line key={j} x1={x} x2={x + 2.2} y1={base - (j + 1) * sc} y2={base - (j + 1) * sc} stroke={theme.text} strokeWidth={0.25} opacity={0.6} />
            ))}
            <text x={cx(i)} y={base + 6} textAnchor="middle" fill={theme.text} fontSize={4.4} {...font}>{c} L jug</text>
            <text x={cx(i)} y={base - c * sc - 1.6} textAnchor="middle" fill={hit ? theme.good : theme.accent} fontSize={4.6} {...font}>{Math.round(lv * 10) / 10}</text>
          </g>
        );
      })}
      {active && move.kind === 'fill' && (
        <line x1={cx(move.from)} x2={cx(move.from)} y1={17} y2={base - levels[move.from] * sc} stroke={WATER} strokeWidth={1.6} />
      )}
      {active && move.kind === 'empty' && (
        <line x1={cx(move.from)} x2={cx(move.from)} y1={base} y2={base + 2.5} stroke={WATER} strokeWidth={1.6} />
      )}
      {active && move.kind === 'pour' && (() => {
        const x1 = cx(move.from) + (cx(move.to) > cx(move.from) ? w / 2 : -w / 2);
        const y1 = base - p.caps[move.from] * sc;
        const x2 = cx(move.to);
        const y2 = base - levels[move.to] * sc;
        return <path d={`M${x1} ${y1} Q${x2} ${y1 - 3} ${x2} ${y2}`} stroke={WATER} strokeWidth={1.6} fill="none" />;
      })()}
    </svg>
  );
};

const River: React.FC<{ p: JugsParams; t: number }> = ({ p, t }) => {
  const n = p.river.length;
  const m = p.items.length;
  const pos = Math.min(n - 1e-6, t * n);
  const k = Math.floor(pos);
  const u = seg(pos - k, 0.05, 0.85);
  const before = k === 0 ? { far: 0, boatFar: false } : p.river[k - 1].state;
  const move = p.river[k];
  const x = (far: boolean) => (far ? 80 : 20);
  const boatX = lerp(x(before.boatFar), x(move.toFar), u);
  const rowH = 50 / Math.max(m, 4);
  const y = (i: number) => 22 + rowH * (i + 0.5);
  return (
    <svg viewBox="0 0 100 92" style={{ width: '100%', display: 'block' }}>
      <rect x={0} y={16} width={30} height={72} fill="#14532d" opacity={0.55} />
      <rect x={70} y={16} width={30} height={72} fill="#14532d" opacity={0.55} />
      <rect x={30} y={16} width={40} height={72} fill="#0c4a6e" opacity={0.75} />
      <text x={50} y={8} textAnchor="middle" fill={theme.accent} fontSize={4.6} {...font}>
        {t <= 0 ? 'start' : `crossing ${k + 1} of ${n}`}
      </text>
      <text x={50} y={13.5} textAnchor="middle" fill={theme.dim} fontSize={3.2} {...font}>
        {p.eats.map(([a, b]) => `${p.items[a]} eats ${p.items[b]}`).join(' · ')}
      </text>
      {p.items.map((name, i) => {
        const wasFar = ((before.far >> i) & 1) === 1;
        const carried = t > 0 && move.carry.includes(i);
        const ix = carried ? lerp(x(wasFar) + (wasFar ? 0 : 0), x(move.toFar), u) : x(wasFar);
        const iy = carried ? y(i) - 2 * Math.sin(Math.PI * u) : y(i);
        const dx = carried ? (move.toFar ? 8 : -8) * 0 : 0;
        return (
          <g key={name} transform={`translate(${ix + dx} ${iy})`}>
            <rect x={-8} y={-4.2} width={16} height={8.4} rx={2} fill={COLORS[i % 5]} />
            <text x={0} y={1.6} textAnchor="middle" fill="#0b1020" fontSize={4} {...font}>{name}</text>
          </g>
        );
      })}
      <g transform={`translate(${boatX} 80)`}>
        <path d="M-9 -3 H9 L6 3 H-6 Z" fill="#a16207" />
        <circle cx={0} cy={-7} r={3.4} fill="#fde68a" />
        <text x={0} y={-5.8} textAnchor="middle" fill="#0b1020" fontSize={3.8} {...font}>F</text>
      </g>
      <text x={15} y={91} textAnchor="middle" fill={theme.dim} fontSize={3.2} {...font}>start</text>
      <text x={85} y={91} textAnchor="middle" fill={theme.dim} fontSize={3.2} {...font}>goal</text>
    </svg>
  );
};

export const JugsBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as JugsParams;
  const frame = useCurrentFrame();
  const t = useReveal(timeline);
  const done = frame >= timeline.reveals[1];
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.035 }}>
      <div style={{ width: size, background: theme.panel, borderRadius: size * 0.03, padding: size * 0.01, boxSizing: 'border-box' }}>
        {p.variant === 'river' ? <River p={p} t={t} /> : <Jugs p={p} t={t} done={done} />}
      </div>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
