// An original blocky character drawn in SVG with a little fake depth. Feet at (0,0); about 100 units tall.
import React from 'react';
import type { Action, Face } from '../../stories/arcs';
import type { Look } from '../../stories/cast';

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
};

/** A box with a darker right side and lighter top, so flat shapes read as blocks. */
const Box: React.FC<{ x: number; y: number; w: number; h: number; fill: string; d?: number; r?: number }> = ({ x, y, w, h, fill, d = 4, r = 1.5 }) => (
  <g>
    <path d={`M${x + w},${y} l${d},${-d} v${h} l${-d},${d} z`} fill={shade(fill, 0.68)} />
    <path d={`M${x},${y} l${d},${-d} h${w} l${-d},${d} z`} fill={shade(fill, 1.18)} />
    <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />
  </g>
);

function FaceDraw({ face, blink }: { face: Face; blink: boolean }) {
  const eyeH = blink ? 0.6 : face === 'shock' ? 4.6 : 3.4;
  const eye = (cx: number) => <rect x={cx - 1.6} y={-80 - eyeH / 2} width={3.2} height={eyeH} rx={1.2} fill="#111" />;
  const brows =
    face === 'angry' ? (
      <g stroke="#111" strokeWidth={1.4} strokeLinecap="round">
        <line x1={-7.5} y1={-85.5} x2={-2.5} y2={-83.5} />
        <line x1={7.5} y1={-85.5} x2={2.5} y2={-83.5} />
      </g>
    ) : face === 'sad' ? (
      <g stroke="#111" strokeWidth={1.2} strokeLinecap="round">
        <line x1={-7.5} y1={-83.5} x2={-2.5} y2={-85.5} />
        <line x1={7.5} y1={-83.5} x2={2.5} y2={-85.5} />
      </g>
    ) : null;
  const mouth = {
    happy: <path d="M-5,-74 Q0,-69.5 5,-74" stroke="#111" strokeWidth={1.5} fill="none" strokeLinecap="round" />,
    smug: <path d="M-4,-73 Q2,-71 5,-74.5" stroke="#111" strokeWidth={1.5} fill="none" strokeLinecap="round" />,
    sad: <path d="M-4.5,-71 Q0,-74.5 4.5,-71" stroke="#111" strokeWidth={1.5} fill="none" strokeLinecap="round" />,
    angry: <path d="M-4.5,-71.5 L4.5,-71.5" stroke="#111" strokeWidth={1.6} strokeLinecap="round" />,
    shock: <ellipse cx={0} cy={-72} rx={2.4} ry={3} fill="#111" />,
    neutral: <path d="M-3.5,-72.5 L3.5,-72.5" stroke="#111" strokeWidth={1.4} strokeLinecap="round" />,
  }[face];
  return (
    <g>
      {eye(-4.5)}
      {eye(4.5)}
      {brows}
      {mouth}
      {face === 'sad' && <rect x={-6.2} y={-77} width={1.4} height={4} rx={0.7} fill="#7cc5ff" />}
    </g>
  );
}

function HatDraw({ hat, color, crown }: { hat: Look['hat']; color: string; crown?: boolean }) {
  if (crown)
    return (
      <g>
        <path d="M-12,-90 L-12,-99 L-6,-94 L0,-101 L6,-94 L12,-99 L12,-90 Z" fill="#ffd60a" stroke="#c99700" strokeWidth={0.8} />
        <circle cx={0} cy={-95} r={1.4} fill="#e63946" />
      </g>
    );
  switch (hat) {
    case 'cap':
      return (
        <g>
          <Box x={-12.5} y={-93} w={25} h={6} fill={color} d={3} />
          <rect x={-2} y={-89} width={19} height={3} rx={1.2} fill={shade(color, 0.8)} />
        </g>
      );
    case 'spiky':
      return <path d="M-12.5,-87 L-10,-96 L-6,-90 L-2,-98 L2,-90 L6,-97 L10,-90 L12.5,-95 L12.5,-87 Z" fill={color} />;
    case 'beanie':
      return (
        <g>
          <Box x={-12.5} y={-95} w={25} h={9} fill={color} d={3} r={4} />
          <circle cx={0} cy={-97} r={2.6} fill={shade(color, 1.3)} />
        </g>
      );
    case 'tophat':
      return (
        <g>
          <rect x={-15} y={-90} width={30} height={3} fill="#111" />
          <Box x={-9} y={-104} w={18} h={14} fill="#1a1a1a" d={3} />
          <rect x={-9} y={-93} width={18} height={2.5} fill={color} />
        </g>
      );
    case 'headphones':
      return (
        <g>
          <path d="M-13,-80 Q-13,-96 0,-96 Q13,-96 13,-80" stroke={color} strokeWidth={2.6} fill="none" />
          <rect x={-15.5} y={-84} width={4.5} height={8} rx={1.5} fill={color} />
          <rect x={11} y={-84} width={4.5} height={8} rx={1.5} fill={color} />
        </g>
      );
    case 'bob':
      return <path d="M-13.5,-70 L-13.5,-90 Q0,-97 13.5,-90 L13.5,-70 L10,-70 L10,-84 L-10,-84 L-10,-70 Z" fill={color} />;
    case 'bun':
      return (
        <g>
          <path d="M-12.5,-84 L-12.5,-90 Q0,-95 12.5,-90 L12.5,-84 Z" fill={color} />
          <circle cx={0} cy={-96} r={4.5} fill={color} />
        </g>
      );
    case 'horns':
      return (
        <g fill="#c1121f">
          <path d="M-11,-88 L-14,-97 L-6,-89 Z" />
          <path d="M11,-88 L14,-97 L6,-89 Z" />
        </g>
      );
    default:
      return null;
  }
}

export interface BlockyProps {
  look: Look;
  action: Action;
  face: Face;
  /** Frames since the shot started. */
  t: number;
  crown?: boolean;
  shadow?: boolean;
  /** Seed for small per-character timing differences. */
  phase?: number;
}

/** Limb angles (degrees) and body offset for one frame of an action. */
function pose(action: Action, t: number) {
  const s = (period: number, amp: number, off = 0) => Math.sin((t + off) * ((2 * Math.PI) / period)) * amp;
  let legL = 0, legR = 0, armL = s(60, 4), armR = -s(60, 4), y = s(46, 0.8) - 0.8, rot = 0, headTilt = 0, x = 0;
  switch (action) {
    case 'walk':
      legL = s(16, 26); legR = -legL; armL = -legL * 0.9; armR = legL * 0.9; y = -Math.abs(s(16, 2));
      break;
    case 'run':
      legL = s(10, 42); legR = -legL; armL = -legL; armR = legL; y = -Math.abs(s(10, 4)); rot = 6;
      break;
    case 'sneak':
      legL = s(24, 16); legR = -legL; armL = -40 + s(24, 6); armR = -40 - s(24, 6); y = 3; rot = 8;
      break;
    case 'jump': {
      const k = Math.abs(Math.sin((t * Math.PI) / 20));
      y = -k * 34; legL = 18 * k; legR = -18 * k; armL = 150 * k; armR = -150 * k;
      break;
    }
    case 'cheer':
      armL = 160 - s(10, 14); armR = -160 + s(10, 14); y = -Math.abs(s(20, 7));
      break;
    case 'dance':
      armL = 120 + s(14, 50); armR = -120 + s(14, 50); legL = s(14, 14); legR = -legL; rot = s(28, 8); y = -Math.abs(s(14, 3));
      break;
    case 'sad':
      armL = 4; armR = -4; headTilt = 12; y = 1.5 + s(60, 0.6);
      break;
    case 'fall': {
      const k = Math.min(1, t / 40);
      rot = 140 * k; y = k * k * 20; armL = 150; armR = -150; legL = 25; legR = -25; x = k * 6;
      break;
    }
    case 'point':
      armR = -95 + s(30, 4); armL = 6;
      break;
    case 'shock':
      armL = 135 + s(4, 4); armR = -135 - s(4, 4); x = s(3, 0.8); y = -2;
      break;
    case 'angry':
      armL = 25 + s(6, 10); armR = -25 - s(6, 10); x = s(4, 1.2);
      break;
    case 'think':
      armR = 150; armL = 6; headTilt = -8;
      break;
    case 'laugh':
      armL = 25 + s(8, 6); armR = -25 - s(8, 6); y = -Math.abs(s(8, 2.2)); headTilt = s(8, 4) - 6;
      break;
  }
  return { legL, legR, armL, armR, y, rot, headTilt, x };
}

export const Blocky: React.FC<BlockyProps> = ({ look, action, face, t, crown, shadow, phase = 0 }) => {
  const p = pose(action, t + phase);
  const blink = (t + phase * 7) % 95 < 4;
  const L = shadow ? { skin: '#14121f', shirt: '#1d1a2e', pants: '#0d0b16', hat: 'none' as const, hatColor: '#000' } : look;
  return (
    <g transform={`translate(${p.x},${p.y}) rotate(${p.rot},0,-40)`}>
      {/* back arm */}
      <g transform={`rotate(${p.armL},-17.5,-58)`}>
        <Box x={-23} y={-60} w={9} h={30} fill={shade(L.shirt, 0.85)} d={3} />
        <rect x={-23} y={-36} width={9} height={6} rx={1} fill={shade(L.skin, 0.9)} />
      </g>
      <g transform={`rotate(${p.legL},-6,-30)`}>
        <Box x={-12} y={-31} w={11} h={31} fill={shade(L.pants, 0.9)} d={3} />
      </g>
      <g transform={`rotate(${p.legR},6,-30)`}>
        <Box x={1} y={-31} w={11} h={31} fill={L.pants} d={3} />
      </g>
      <Box x={-14} y={-62} w={28} h={33} fill={L.shirt} d={5} />
      <g transform={`rotate(${p.headTilt},0,-64)`}>
        <Box x={-12} y={-88} w={24} h={24} fill={L.skin} d={5} r={3} />
        {!shadow && <FaceDraw face={face} blink={blink} />}
        {shadow && (
          <g>
            <rect x={-6.5} y={-81} width={3.4} height={3} fill="#f8f8f8" />
            <rect x={3.1} y={-81} width={3.4} height={3} fill="#f8f8f8" />
          </g>
        )}
        <HatDraw hat={L.hat} color={L.hatColor} crown={crown} />
      </g>
      {/* front arm */}
      <g transform={`rotate(${p.armR},17.5,-58)`}>
        <Box x={14} y={-60} w={9} h={30} fill={L.shirt} d={3} />
        <rect x={14} y={-36} width={9} height={6} rx={1} fill={L.skin} />
      </g>
    </g>
  );
};
