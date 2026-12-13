import React from 'react';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { COLORS, Choices, Fact } from '../../visuals/quiz';
import { seg, useReveal } from '../../visuals/progress';
import type { IllusionParams, Seg, Fins } from './index';

const A = COLORS[0];
const B = COLORS[1];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const VH = { 'muller-lyer': 56, ebbinghaus: 56, ponzo: 70, contrast: 50 } as const;

const Dash: React.FC<{ x: number; y1: number; y2: number; o: number }> = ({ x, y1, y2, o }) => (
  <line x1={x} y1={y1} x2={x} y2={y2} stroke={theme.text} strokeWidth={0.5} strokeDasharray="1.6 1.6" opacity={0.8 * o} />
);

const Fin: React.FC<{ s: Seg; style: Fins; color: string; o: number }> = ({ s, style, color, o }) => {
  const fl = 8;
  const dx = fl * Math.cos(0.65) * (style === 'tips' ? 1 : -1);
  const dy = fl * Math.sin(0.65);
  const ends: [number, number][] = [[s.x1, 1], [s.x2, -1]];
  return (
    <g stroke={color} strokeWidth={1.8} strokeLinecap="round" opacity={o}>
      {ends.map(([x, sg], i) => (
        <g key={i}>
          <line x1={x} y1={s.y1} x2={x + sg * dx} y2={s.y1 - dy} />
          <line x1={x} y1={s.y1} x2={x + sg * dx} y2={s.y1 + dy} />
        </g>
      ))}
    </g>
  );
};

const Bars: React.FC<{ p: IllusionParams; t: number; ponzo: boolean }> = ({ p, t, ponzo }) => {
  const [a, b] = p.segs!;
  const fade = 1 - seg(t, 0, 0.25);
  const slide = seg(t, 0.3, 0.7);
  const guide = seg(t, 0.55, 0.8);
  const yA = a.y1;
  const yB = lerp(b.y1, yA + 6, slide);
  const w = ponzo ? 3.2 : 1.8;
  return (
    <g>
      {ponzo && (
        <g stroke={theme.line} strokeWidth={2.2} strokeLinecap="round" opacity={fade}>
          <line x1={20} y1={68} x2={45} y2={2} />
          <line x1={80} y1={68} x2={55} y2={2} />
        </g>
      )}
      {!ponzo && p.fins && <Fin s={a} style={p.fins[0]} color={A} o={fade} />}
      {!ponzo && p.fins && <Fin s={{ ...b, y1: b.y1 }} style={p.fins[1]} color={B} o={fade} />}
      <Dash x={a.x1} y1={yA - 7} y2={yA + 14} o={guide} />
      <Dash x={a.x2} y1={yA - 7} y2={yA + 14} o={guide} />
      <line x1={a.x1} y1={yA} x2={a.x2} y2={yA} stroke={A} strokeWidth={w} strokeLinecap={ponzo ? 'butt' : 'round'} />
      <line x1={b.x1} y1={yB} x2={b.x2} y2={yB} stroke={B} strokeWidth={w} strokeLinecap={ponzo ? 'butt' : 'round'} />
    </g>
  );
};

const Ring: React.FC<{ cx: number; cy: number; n: number; rr: number; d: number; o: number }> = ({ cx, cy, n, rr, d, o }) => (
  <g fill={theme.dim} opacity={0.55 * o}>
    {Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      return <circle key={i} cx={cx + Math.cos(a) * d} cy={cy + Math.sin(a) * d} r={rr} />;
    })}
  </g>
);

const Circles: React.FC<{ p: IllusionParams; t: number }> = ({ p, t }) => {
  const [a, b] = p.circles!;
  const fade = 1 - seg(t, 0, 0.3);
  const slide = seg(t, 0.35, 0.7);
  const guide = seg(t, 0.65, 0.85);
  const ax = lerp(a.cx, 38, slide);
  const bx = lerp(b.cx, 62, slide);
  const rings = [a, b].map((c, i) => {
    const big = p.bigRing === i;
    const rr = big ? 7.5 : 3;
    const n = big ? 6 : 8;
    const d = big ? Math.max(c.r + rr + 2.5, 2 * rr + 1.5) : c.r + rr + 2.5;
    return <Ring key={i} cx={c.cx} cy={c.cy} n={n} rr={rr} d={d} o={fade} />;
  });
  const rmax = Math.max(a.r, b.r);
  return (
    <g>
      {rings}
      <line x1={30} x2={70} y1={a.cy - rmax} y2={a.cy - rmax} stroke={theme.text} strokeWidth={0.4} strokeDasharray="1.6 1.6" opacity={0.8 * guide} />
      <line x1={30} x2={70} y1={a.cy + rmax} y2={a.cy + rmax} stroke={theme.text} strokeWidth={0.4} strokeDasharray="1.6 1.6" opacity={0.8 * guide} />
      <circle cx={ax} cy={a.cy} r={a.r} fill={A} />
      <circle cx={bx} cy={b.cy} r={b.r} fill={B} />
    </g>
  );
};

const mix = (hexA: string, hexB: string, t: number) => {
  const g = (h: string) => parseInt(h.slice(1, 3), 16);
  const v = Math.round(lerp(g(hexA), g(hexB), t));
  return `rgb(${v},${v},${v})`;
};

const Contrast: React.FC<{ p: IllusionParams; t: number }> = ({ p, t }) => {
  const fade = seg(t, 0, 0.5);
  const lab = seg(t, 0.55, 0.8);
  const dark = '#141414';
  const light = '#e6e6e6';
  const bg = [p.darkSide === 0 ? dark : light, p.darkSide === 0 ? light : dark];
  const neutral = '#808080';
  const nv = (h: string) => mix(h, neutral, fade);
  return (
    <g>
      {[0, 1].map((i) => {
        const x = 2 + i * 50;
        const cx = x + 23;
        return (
          <g key={i}>
            <rect x={x} y={2} width={46} height={40} rx={2} fill={nv(bg[i])} />
            <rect x={cx - 10} y={12} width={20} height={20} fill={p.grays![i]} />
            <text x={cx} y={49} textAnchor="middle" fontSize={5} fontWeight={800} fontFamily={theme.font} fill={i === 0 ? A : B} opacity={lab}>
              {p.grays![i]}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const IllusionBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const p = puzzle.params as IllusionParams;
  const t = useReveal(timeline);
  const vh = VH[p.variant];
  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.03 }}>
      <svg width={size} height={(size * vh) / 100} viewBox={`0 0 100 ${vh}`} style={{ background: theme.panel, borderRadius: size * 0.03 }}>
        {p.variant === 'muller-lyer' && <Bars p={p} t={t} ponzo={false} />}
        {p.variant === 'ponzo' && <Bars p={p} t={t} ponzo />}
        {p.variant === 'ebbinghaus' && <Circles p={p} t={t} />}
        {p.variant === 'contrast' && <Contrast p={p} t={t} />}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
