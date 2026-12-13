// Flat overlay effects drawn over the 3D shot: confetti, coins, sparkles and rain.
import React from 'react';

export const W = 1080;
export const H = 1920;

export const Confetti: React.FC<{ t: number }> = ({ t }) => (
  <g>
    {Array.from({ length: 90 }, (_, i) => {
      const x = (i * 97 + Math.sin(i) * 300 + 2000) % W;
      const y = -40 + (t * (9 + (i % 5) * 2) - (i % 13) * 30);
      const c = ['#ff006e', '#ffbe0b', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607'][i % 6];
      return y > -40 && y < H ? <rect key={i} x={x + Math.sin((t + i) / 6) * 30} y={y} width={18} height={30} fill={c} transform={`rotate(${(t * 8 + i * 40) % 360},${x},${y})`} /> : null;
    })}
  </g>
);

export const Coins: React.FC<{ t: number }> = ({ t }) => (
  <g>
    {Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const v = 18 + (i % 4) * 6;
      const x = 540 + Math.cos(a) * v * t * 0.9;
      const y = 1050 + Math.sin(a) * v * t * 0.6 - 25 * t + 0.9 * t * t;
      return y < H ? (
        <g key={i} transform={`translate(${x},${y}) scale(${Math.abs(Math.cos((t + i) / 4)) * 0.8 + 0.2},1)`}>
          <circle r={26} fill="#ffd60a" stroke="#c99700" strokeWidth={6} />
          <rect x={-5} y={-13} width={10} height={26} fill="#c99700" />
        </g>
      ) : null;
    })}
  </g>
);

export const Sparkle: React.FC<{ t: number }> = ({ t }) => (
  <g>
    {Array.from({ length: 14 }, (_, i) => {
      const x = 220 + ((i * 173) % 640);
      const y = 800 + ((i * 251) % 700);
      const s = Math.max(0, Math.sin((t + i * 5) / 6)) * 34;
      return <path key={i} d={`M${x},${y - s} L${x + s / 4},${y - s / 4} L${x + s},${y} L${x + s / 4},${y + s / 4} L${x},${y + s} L${x - s / 4},${y + s / 4} L${x - s},${y} L${x - s / 4},${y - s / 4} Z`} fill="#fff8c4" />;
    })}
  </g>
);

export const Rain: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <rect width={W} height={H} fill="#0a1a3a" opacity={0.28} />
    {Array.from({ length: 70 }, (_, i) => {
      const x = (i * 151) % W;
      const y = ((t * 38 + i * 97) % (H + 200)) - 100;
      return <rect key={i} x={x} y={y} width={5} height={60} fill="#9ecbff" opacity={0.55} />;
    })}
  </g>
);

