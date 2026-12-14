import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

import type { BoardProps } from '../../visuals/boards';
import { theme } from '../../visuals/theme';
import { Choices, Fact, useSimTime } from '../../visuals/quiz';
import { PALETTE, type Obj, type Scene, type SpotParams } from './index';

const INK = '#101830';
const RING = '#ff2d55';

const Shape: React.FC<{ o: Obj }> = ({ o }) => {
  const col = PALETTE[o.c];
  const sw = 0.04;
  const common = { stroke: INK, strokeWidth: sw, strokeLinejoin: 'round' as const };
  let body: React.ReactNode = null;
  switch (o.kind) {
    case 'house':
      body = (
        <>
          <rect x={-0.4} y={-0.05} width={0.8} height={0.5} fill={col} {...common} />
          <polygon points="-0.52,-0.05 0,-0.5 0.52,-0.05" fill="#8a3b2e" {...common} />
          <rect x={-0.08} y={0.17} width={0.17} height={0.28} fill="#5b3a29" {...common} />
          <rect x={0.17} y={0.05} width={0.15} height={0.15} fill="#cfeaff" {...common} />
        </>
      );
      break;
    case 'tree':
      body = (
        <>
          <rect x={-0.07} y={0.1} width={0.14} height={0.4} fill="#7a4b2a" {...common} />
          <circle cx={0} cy={-0.1} r={0.38} fill={col} {...common} />
        </>
      );
      break;
    case 'sun':
      body = (
        <>
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1={Math.cos((i * Math.PI) / 4) * 0.38} y1={Math.sin((i * Math.PI) / 4) * 0.38} x2={Math.cos((i * Math.PI) / 4) * 0.52} y2={Math.sin((i * Math.PI) / 4) * 0.52} stroke={col} strokeWidth={0.08} strokeLinecap="round" />
          ))}
          <circle cx={0} cy={0} r={0.3} fill={col} {...common} />
        </>
      );
      break;
    case 'cloud':
      body = (
        <g fill={col} {...common}>
          <circle cx={-0.22} cy={0.05} r={0.2} />
          <circle cx={0.02} cy={-0.08} r={0.27} />
          <circle cx={0.26} cy={0.06} r={0.19} />
          <rect x={-0.22} y={0.05} width={0.48} height={0.2} stroke="none" />
        </g>
      );
      break;
    case 'flower':
      body = (
        <>
          <line x1={0} y1={0} x2={0} y2={0.5} stroke="#2f8f3a" strokeWidth={0.07} strokeLinecap="round" />
          {Array.from({ length: 5 }, (_, i) => (
            <circle key={i} cx={Math.cos((i * 2 * Math.PI) / 5) * 0.2} cy={-0.12 + Math.sin((i * 2 * Math.PI) / 5) * 0.2} r={0.17} fill={col} {...common} />
          ))}
          <circle cx={0} cy={-0.12} r={0.11} fill="#fff3b0" {...common} />
        </>
      );
      break;
    case 'fish':
      body = (
        <>
          <polygon points="0.25,0 0.5,-0.22 0.5,0.22" fill={col} {...common} />
          <ellipse cx={-0.05} cy={0} rx={0.38} ry={0.25} fill={col} {...common} />
          <circle cx={-0.22} cy={-0.06} r={0.07} fill="#fff" />
          <circle cx={-0.23} cy={-0.06} r={0.035} fill={INK} />
        </>
      );
      break;
    case 'bubble':
      body = <circle cx={0} cy={0} r={0.4} fill="rgba(255,255,255,0.3)" stroke="#fff" strokeWidth={0.08} />;
      break;
    case 'jelly':
      body = (
        <>
          {[-0.25, -0.08, 0.08, 0.25].map((x) => (
            <path key={x} d={`M${x} 0 q0.07 0.15 0 0.3 q-0.07 0.1 0 0.2`} fill="none" stroke={col} strokeWidth={0.06} strokeLinecap="round" />
          ))}
          <path d="M-0.4 0.05 a0.4 0.45 0 0 1 0.8 0 z" fill={col} {...common} />
        </>
      );
      break;
    case 'starfish':
      body = (
        <polygon
          points={Array.from({ length: 10 }, (_, i) => {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const r = i % 2 ? 0.2 : 0.5;
            return `${Math.cos(a) * r},${Math.sin(a) * r}`;
          }).join(' ')}
          fill={col}
          {...common}
        />
      );
      break;
    case 'weed':
      body = <path d="M0 0.5 C-0.25 0.3 0.25 0.1 0 -0.1 S-0.2 -0.35 0 -0.5" fill="none" stroke={col} strokeWidth={0.13} strokeLinecap="round" />;
      break;
  }
  return <g transform={`translate(${o.x} ${o.y}) scale(${o.s})`}>{body}</g>;
};

const Picture: React.FC<{ scene: Scene; x: number; y: number; w: number; rings: SpotParams['diffs']; shown: number; frame: number; frameColour?: string }> = ({ scene, x, y, w, rings, shown, frame, frameColour }) => {
  const sea = scene.theme === 'sea';
  return (
    <svg x={x} y={y} width={w} height={w} viewBox="0 0 100 100">
      <rect x={0} y={0} width={100} height={100} fill={sea ? '#0e3a5f' : '#bfe6ff'} />
      {!sea && <rect x={0} y={58} width={100} height={42} fill="#d9b77e" />}
      {sea && <rect x={0} y={90} width={100} height={10} fill="#c9a66b" />}
      {scene.objs.map((o) => (
        <Shape key={o.id} o={o} />
      ))}
      {rings.map((d, i) => {
        if (i >= shown) return null;
        const grow = Math.min(1, (frame - (d as any).at) / 6);
        const r = d.r * (0.6 + 0.4 * Math.max(0, grow));
        return (
          <g key={d.id} opacity={Math.max(0, grow)}>
            <circle cx={d.x} cy={d.y} r={r} fill="none" stroke="#fff" strokeWidth={3.4} />
            <circle cx={d.x} cy={d.y} r={r} fill="none" stroke={RING} strokeWidth={1.9} />
          </g>
        );
      })}
      <rect x={0.75} y={0.75} width={98.5} height={98.5} fill="none" stroke={frameColour ?? theme.line} strokeWidth={frameColour ? 3 : 1.5} />
    </svg>
  );
};

export const SpotDiffBoard: React.FC<BoardProps> = ({ puzzle, timeline, size }) => {
  const frame = useCurrentFrame();
  const p = puzzle.params as SpotParams;
  const t = useSimTime(timeline, 1);
  const n = p.diffs.length;
  const shown = t <= 0 ? 0 : Math.min(n, Math.floor(interpolate(t, [0, 0.92], [0, n + 0.001])) + 1);
  // each ring pops at its own frame
  const run = timeline.lines.find((l) => l.id === 's0')!;
  const startF = run.from + (run.to - run.from) * 0.55;
  const endF = run.to + 28;
  const rings = p.diffs.map((d, i) => ({ ...d, at: startF + ((i + 0.1) * (endF - startF) * 0.92) / n }));
  const answered = frame >= timeline.reveals[1];

  const pair = p.variant !== 'panel';
  const pw = pair ? (size - 14) / 2 : size * 0.36;
  const W = size;
  const H = pair ? pw + 56 : pw * 2 + 14;

  return (
    <div style={{ width: size, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: size * 0.025 }}>
      <svg width={W} height={H}>
        {pair ? (
          <>
            <Picture scene={p.scenes[0]} x={0} y={0} w={pw} rings={p.diffs.map((d, i) => rings[i])} shown={shown} frame={frame} />
            <Picture scene={p.scenes[1]} x={pw + 14} y={0} w={pw} rings={rings} shown={shown} frame={frame} />
            {p.variant === 'count' && (
              <text x={W / 2} y={pw + 46} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={40} fill={theme.accent}>
                {shown > 0 ? `Found: ${shown}` : 'Find them all'}
              </text>
            )}
          </>
        ) : (
          p.scenes.map((s, i) => {
            const x = i === 2 ? (W - pw) / 2 : i === 0 ? W / 2 - pw - 7 : W / 2 + 7;
            const y = i === 2 ? pw + 14 : 0;
            const isOdd = i === p.odd;
            return (
              <g key={i}>
                <Picture scene={s} x={x} y={y} w={pw} rings={isOdd ? rings : []} shown={shown} frame={frame} frameColour={answered && isOdd ? theme.good : undefined} />
              </g>
            );
          })
        )}
      </svg>
      <Choices puzzle={puzzle} timeline={timeline} size={size} />
      <Fact text={p.fact} timeline={timeline} size={size} />
    </div>
  );
};
