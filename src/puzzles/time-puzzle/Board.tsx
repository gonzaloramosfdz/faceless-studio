import React from 'react';
import { interpolate } from 'remotion';
import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact, useSimTime } from '../../visuals/quiz';
import { MONTHS, type TimeParams } from './index';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const Steps: React.FC<{ p: TimeParams; simT: number; size: number }> = ({ p, simT, size }) => {
  const row = size * 0.105;
  return (
    <svg width={size} height={row * p.steps.length + 6}>
      {p.steps.map((s, i) => {
        const a = interpolate(simT, [i, i + 0.5], [0, 1], clamp);
        const y = row * (i + 0.5);
        return (
          <g key={i} opacity={a} transform={`translate(${(1 - a) * 40} 0)`}>
            <circle cx={size * 0.05} cy={y} r={size * 0.03} fill={COLORS[i % 3]} />
            <text x={size * 0.05} y={y + size * 0.014} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={size * 0.038} fill={theme.bg}>
              {i + 1}
            </text>
            <text x={size * 0.11} y={y - size * 0.01} fontFamily={theme.font} fontWeight={700} fontSize={size * 0.032} fill={theme.dim}>
              {s.text}
            </text>
            <text x={size * 0.11} y={y + size * 0.04} fontFamily={theme.font} fontWeight={800} fontSize={size * 0.048} fill={theme.text}>
              {s.value}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const WeekdayBoard: React.FC<{ p: TimeParams; simT: number; size: number }> = ({ p, simT, size }) => {
  const n = p.steps.length;
  const flipped = interpolate(simT, [0, 0.6], [0, 1], clamp);
  const sweep = interpolate(simT, [n, n + 1], [0, 1], clamp);
  // the highlight races round the week and settles on the answer
  const pos = sweep < 1 ? (sweep * (14 + p.weekdayIndex)) % 7 : p.weekdayIndex;
  const chip = size / 7;
  return (
    <>
      <svg width={size} height={size * 0.3}>
        <g transform={`translate(${size / 2} ${size * 0.15}) scale(1 ${0.2 + 0.8 * flipped})`}>
          <rect x={-size * 0.3} y={-size * 0.13} width={size * 0.6} height={size * 0.26} rx={22} fill={theme.panel} stroke={theme.line} strokeWidth={4} />
          <rect x={-size * 0.3} y={-size * 0.13} width={size * 0.6} height={size * 0.075} rx={22} fill="#f87171" />
          <text x={0} y={-size * 0.068} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={size * 0.048} fill={theme.bg}>
            {MONTHS[p.m - 1].toUpperCase()} {p.y}
          </text>
          <text x={0} y={size * 0.085} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={size * 0.15} fill={theme.text}>
            {p.d}
          </text>
        </g>
      </svg>
      <Steps p={p} simT={simT} size={size} />
      <svg width={size} height={chip * 0.9}>
        {DAY3.map((w, i) => {
          const hit = sweep >= 1 ? i === p.weekdayIndex : Math.abs(i - pos) < 0.5 && sweep > 0;
          return (
            <g key={w}>
              <rect x={i * chip + 4} y={4} width={chip - 8} height={chip * 0.8} rx={14} fill={hit ? (sweep >= 1 ? theme.good : theme.accent) : theme.panel} />
              <text x={i * chip + chip / 2} y={chip * 0.5} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={chip * 0.32} fill={hit ? theme.bg : theme.dim}>
                {w}
              </text>
            </g>
          );
        })}
      </svg>
    </>
  );
};

const ClockBoard: React.FC<{ p: TimeParams; simT: number; size: number }> = ({ p, simT, size }) => {
  const R = size * 0.2;
  const cx = size / 2, cy = R + 24;
  const hourEnd = 30 * (p.hour % 12) + 0.5 * p.minute;
  const minEnd = 6 * p.minute;
  const minDeg = minEnd * interpolate(simT, [0.1, 1.2], [0, 1], clamp);
  const hourDeg = 30 * (p.hour % 12) + 0.5 * p.minute * interpolate(simT, [0.1, 1.2], [0, 1], clamp);
  const pt = (deg: number, len: number) => ({ x: cx + len * Math.sin((deg * Math.PI) / 180), y: cy - len * Math.cos((deg * Math.PI) / 180) });
  const show = interpolate(simT, [2, 3], [0, 1], clamp);
  // wedge for the short way round
  const a1 = hourEnd, a2 = minEnd;
  let from = Math.min(a1, a2), to = Math.max(a1, a2);
  if (to - from > 180) [from, to] = [to, from + 360];
  const s = pt(from, R * 0.8), e = pt(to, R * 0.8);
  const hh = pt(hourDeg, R * 0.55), mm = pt(minDeg, R * 0.85);
  return (
    <>
      <svg width={size} height={cy + R + 24}>
        <circle cx={cx} cy={cy} r={R} fill={theme.panel} stroke={theme.line} strokeWidth={8} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = pt(i * 30, R * 0.88), b = pt(i * 30, R * 0.97);
          const t = pt(i * 30, R * 0.74);
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={theme.dim} strokeWidth={4} />
              <text x={t.x} y={t.y + R * 0.07} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={R * 0.18} fill={theme.dim}>
                {i === 0 ? 12 : i}
              </text>
            </g>
          );
        })}
        {show > 0 && <path d={`M ${cx} ${cy} L ${s.x} ${s.y} A ${R * 0.8} ${R * 0.8} 0 ${to - from > 180 ? 1 : 0} 1 ${e.x} ${e.y} Z`} fill={theme.accent} opacity={0.35 * show} />}
        <line x1={cx} y1={cy} x2={hh.x} y2={hh.y} stroke={COLORS[1]} strokeWidth={14} strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={mm.x} y2={mm.y} stroke={COLORS[2]} strokeWidth={9} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={11} fill={theme.text} />
        {show > 0 && (
          <text x={cx} y={cy + R * 0.42} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={R * 0.26} fill={theme.accent} opacity={show}>
            {Number.isInteger(p.angle) ? p.angle : p.angle.toFixed(1)}°
          </text>
        )}
      </svg>
      <Steps p={p} simT={simT} size={size} />
    </>
  );
};

const FridayBoard: React.FC<{ p: TimeParams; simT: number; size: number }> = ({ p, simT, size }) => {
  const cols = 4, cw = size / cols, ch = size * 0.19;
  return (
    <svg width={size} height={ch * 3 + 8}>
      {p.thirteenths.map((w, i) => {
        const a = interpolate(simT, [i * 0.5, i * 0.5 + 0.5], [0, 1], clamp);
        const fri = w === 5;
        const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
        return (
          <g key={i} opacity={a} transform={`translate(${x} ${y})`}>
            <rect x={6} y={6} width={cw - 12} height={ch - 12} rx={16} fill={fri ? '#f87171' : theme.panel} stroke={fri ? '#fecaca' : theme.line} strokeWidth={3} />
            <text x={cw / 2} y={ch * 0.38} textAnchor="middle" fontFamily={theme.font} fontWeight={700} fontSize={cw * 0.16} fill={fri ? theme.bg : theme.dim}>
              {MONTHS[i].slice(0, 3)} 13
            </text>
            <text x={cw / 2} y={ch * 0.75} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={cw * 0.24} fill={fri ? theme.bg : theme.text}>
              {DAY3[w]}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const TimePuzzleBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as TimeParams;
  const total = p.variant === 'weekday' ? p.steps.length + 1 : p.variant === 'clock-angle' ? 3.5 : 6.5;
  const simT = useSimTime(timeline, total);
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      {p.variant === 'weekday' && <WeekdayBoard p={p} simT={simT} size={size} />}
      {p.variant === 'clock-angle' && <ClockBoard p={p} simT={simT} size={size} />}
      {p.variant === 'friday-13' && <FridayBoard p={p} simT={simT} size={size} />}
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size * 0.8} />
    </div>
  );
};
