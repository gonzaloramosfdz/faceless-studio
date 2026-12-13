// Backgrounds for each story world, drawn in a 1080 x 1920 SVG space. Ground level is GROUND.
import React from 'react';

export const W = 1080;
export const H = 1920;
export const GROUND = 1500;

const Block: React.FC<{ x: number; y: number; w: number; h: number; c: string; d?: number }> = ({ x, y, w, h, c, d = 18 }) => {
  const n = parseInt(c.slice(1), 16);
  const k = (m: number) => `rgb(${Math.min(255, ((n >> 16) * m) | 0)},${Math.min(255, (((n >> 8) & 255) * m) | 0)},${Math.min(255, ((n & 255) * m) | 0)})`;
  return (
    <g>
      <path d={`M${x + w},${y} l${d},${-d} v${h} l${-d},${d} z`} fill={k(0.65)} />
      <path d={`M${x},${y} l${d},${-d} h${w} l${-d},${d} z`} fill={k(1.2)} />
      <rect x={x} y={y} width={w} height={h} fill={c} />
    </g>
  );
};

function Sky({ top, bottom, night, f }: { top: string; bottom: string; night?: boolean; f: number }) {
  const clouds = [
    [80, 260, 1], [620, 380, 0.8], [380, 160, 0.6], [860, 220, 1.1],
  ];
  return (
    <g>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#0b0b2b' : top} />
          <stop offset="1" stopColor={night ? '#2b1d5c' : bottom} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#sky)" />
      {night ? (
        <g>
          <circle cx={820} cy={300} r={90} fill="#fff6d5" />
          <circle cx={850} cy={280} r={90} fill="#0b0b2b" opacity={0.0} />
          {Array.from({ length: 40 }, (_, i) => (
            <rect key={i} x={(i * 263) % W} y={(i * 137) % 900} width={6} height={6} fill="#fff" opacity={0.35 + 0.5 * Math.abs(Math.sin((f + i * 13) / 20))} />
          ))}
        </g>
      ) : (
        clouds.map(([x, y, s], i) => {
          const cx = ((x + f * (0.6 + i * 0.15)) % (W + 400)) - 200;
          return (
            <g key={i} transform={`translate(${cx},${y}) scale(${s})`} opacity={0.92}>
              <rect x={0} y={20} width={220} height={50} fill="#fff" />
              <rect x={40} y={-10} width={110} height={40} fill="#fff" />
            </g>
          );
        })
      )}
    </g>
  );
}

/** Studded baseplate floor. */
function Floor({ c, y = GROUND, night }: { c: string; y?: number; night?: boolean }) {
  return (
    <g>
      <defs>
        <pattern id="studs" width="60" height="40" patternUnits="userSpaceOnUse">
          <ellipse cx="30" cy="20" rx="16" ry="7" fill="rgba(255,255,255,0.16)" />
          <ellipse cx="30" cy="22" rx="16" ry="7" fill="rgba(0,0,0,0.12)" />
        </pattern>
      </defs>
      <rect x={0} y={y} width={W} height={H - y} fill={c} />
      <rect x={0} y={y} width={W} height={H - y} fill="url(#studs)" />
      <rect x={0} y={y} width={W} height={10} fill="rgba(255,255,255,0.25)" />
      {night && <rect x={0} y={y} width={W} height={H - y} fill="rgba(10,0,40,0.45)" />}
    </g>
  );
}

function Obby({ f, night }: { f: number; night?: boolean }) {
  const colors = ['#e63946', '#3a86ff', '#ffbe0b', '#06d6a0', '#8338ec', '#fb5607'];
  return (
    <g>
      <Sky top="#4cc9f0" bottom="#bde0fe" night={night} f={f} />
      {/* tower */}
      {Array.from({ length: 9 }, (_, i) => (
        <Block key={i} x={700} y={1280 - i * 140} w={220} h={140} c={colors[i % colors.length]} d={30} />
      ))}
      <rect x={805} y={30} width={8} height={130} fill="#333" />
      <path d="M813,30 L900,58 L813,86 Z" fill="#ffd60a" />
      {/* floating platforms */}
      {[[80, 1120, 0], [300, 900, 1], [90, 690, 2], [330, 470, 3]].map(([x, y, i]) => (
        <Block key={i} x={x} y={y + Math.sin((f + i * 20) / 18) * 10} w={170} h={36} c={colors[(i + 2) % colors.length]} />
      ))}
      <Floor c="#57cc99" night={night} />
      {/* checkpoint pad */}
      <rect x={40} y={GROUND + 4} width={150} height={14} fill="#adb5bd" />
      <rect x={80} y={GROUND - 160} width={8} height={160} fill="#6c757d" />
      <path d="M88,1340 L160,1362 L88,1384 Z" fill="#06d6a0" />
    </g>
  );
}

function Lava({ f, night, rise }: { f: number; night?: boolean; rise: number }) {
  const lavaY = GROUND + 120 - rise;
  const wave = Array.from({ length: 13 }, (_, i) => `L${i * 90},${lavaY + Math.sin((f + i * 9) / 9) * 14}`).join(' ');
  return (
    <g>
      <Sky top="#ff7b00" bottom="#ffd166" night={night} f={f} />
      {[[60, 1000], [820, 860], [420, 700]].map(([x, y], i) => (
        <Block key={i} x={x} y={y + Math.sin((f + i * 15) / 20) * 8} w={200} h={40} c="#8d99ae" />
      ))}
      <Block x={140} y={GROUND} w={800} h={70} c="#6c757d" d={24} />
      <path d={`M0,${H} L0,${lavaY} ${wave} L${W},${lavaY} L${W},${H} Z`} fill="#ff4800" />
      <path d={`M0,${H} L0,${lavaY + 40} ${wave.replace(/L(\d+),([\d.]+)/g, (_, x, y) => `L${x},${Number(y) + 40}`)} L${W},${lavaY + 40} L${W},${H} Z`} fill="#ffb703" opacity={0.6} />
      {Array.from({ length: 8 }, (_, i) => {
        const yy = lavaY - ((f * 3 + i * 70) % 260);
        return <circle key={i} cx={(i * 137) % W} cy={yy} r={10} fill="#ffd60a" opacity={Math.max(0, 1 - (lavaY - yy) / 260)} />;
      })}
    </g>
  );
}

function Tycoon({ f, night }: { f: number; night?: boolean }) {
  return (
    <g>
      <Sky top="#90e0ef" bottom="#caf0f8" night={night} f={f} />
      <Block x={60} y={560} w={960} h={700} c="#f4a261" d={0} />
      <rect x={60} y={560} width={960} height={90} fill="#e76f51" />
      {[150, 450, 750].map((x, i) => (
        <g key={i}>
          <Block x={x} y={700} w={160} h={160} c="#adb5bd" d={20} />
          <rect x={x + 60} y={860} width={40} height={60} fill="#6c757d" />
        </g>
      ))}
      {/* conveyor */}
      <rect x={60} y={1170} width={960} height={44} fill="#343a40" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={60 + ((i * 90 + f * 4) % 960)} y={1176} width={50} height={8} fill="#6c757d" />
      ))}
      {Array.from({ length: 5 }, (_, i) => {
        const x = 60 + ((i * 210 + f * 4) % 960);
        return <Block key={i} x={x} y={1110} w={70} h={60} c="#ffbe0b" d={12} />;
      })}
      <Floor c="#adb5bd" night={night} />
    </g>
  );
}

function Pets({ f, night }: { f: number; night?: boolean }) {
  const eggs = ['#ff6b6b', '#4dabf7', '#ffd43b', '#b197fc'];
  return (
    <g>
      <Sky top="#48cae4" bottom="#ade8f4" night={night} f={f} />
      <rect x={0} y={1180} width={W} height={330} fill="#0096c7" />
      {[[120, 1000], [880, 940]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width={36} height={GROUND - y} fill="#8b5e34" />
          <Block x={x - 90} y={y - 70} w={216} h={70} c="#2d6a4f" d={20} />
        </g>
      ))}
      {eggs.map((c, i) => {
        const x = 220 + i * 170;
        const bob = Math.sin((f + i * 12) / 14) * 6;
        return (
          <g key={i}>
            <Block x={x} y={1290} w={110} h={60} c="#ced4da" d={14} />
            <ellipse cx={x + 55} cy={1230 + bob} rx={46} ry={60} fill={c} />
            <circle cx={x + 40} cy={1210 + bob} r={9} fill="#fff" opacity={0.6} />
          </g>
        );
      })}
      <Floor c="#f2cc8f" night={night} />
    </g>
  );
}

function School({ f, night }: { f: number; night?: boolean }) {
  return (
    <g>
      <Sky top="#74c0fc" bottom="#d0ebff" night={night} f={f} />
      <Block x={80} y={560} w={920} h={760} c="#c1121f" d={30} />
      <rect x={80} y={560} width={920} height={70} fill="#780000" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={140 + (i % 4) * 220} y={690 + Math.floor(i / 4) * 210} width={140} height={140} fill={night ? '#ffd166' : '#bde0fe'} stroke="#fdf0d5" strokeWidth={10} />
      ))}
      <rect x={470} y={1120} width={140} height={200} fill="#5c3d2e" />
      <circle cx={540} cy={680} r={0} />
      <rect x={1010} y={420} width={10} height={1080} fill="#adb5bd" />
      <rect x={1020} y={420} width={50} height={34} fill="#3a86ff" />
      <Floor c="#6c757d" night={night} />
    </g>
  );
}

function Escape({ f, night }: { f: number; night?: boolean }) {
  const beam = Math.sin(f / 30) * 30;
  return (
    <g>
      <Sky top="#6c757d" bottom="#ced4da" night={night ?? true} f={f} />
      <Block x={0} y={800} w={W} h={700} c="#495057" d={0} />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={40 + i * 108} y={830} width={14} height={520} fill="#212529" />
      ))}
      <rect x={0} y={800} width={W} height={30} fill="#343a40" />
      <rect x={760} y={360} width={60} height={440} fill="#343a40" />
      <Block x={710} y={300} w={160} h={90} c="#495057" d={16} />
      <path d={`M790,350 L${380 + beam * 10},${GROUND} L${620 + beam * 10},${GROUND} Z`} fill="#fff3b0" opacity={0.28} />
      <Floor c="#868e96" night={night} />
    </g>
  );
}

function Mansion({ f, night }: { f: number; night?: boolean }) {
  return (
    <g>
      <Sky top="#3c096c" bottom="#7b2cbf" night={night ?? true} f={f} />
      <Block x={170} y={640} w={740} h={860} c="#2b2d42" d={30} />
      <path d="M140,650 L540,330 L940,650 Z" fill="#1b1c2e" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={240 + (i % 3) * 230} y={760 + Math.floor(i / 3) * 260} width={120} height={160}
          fill={(i + Math.floor(f / 45)) % 4 === 0 ? '#ffd166' : '#14213d'} stroke="#8d99ae" strokeWidth={8} />
      ))}
      <rect x={480} y={1300} width={120} height={200} fill="#14213d" stroke="#8d99ae" strokeWidth={8} />
      {[60, 960].map((x, i) => (
        <g key={i} fill="#10002b">
          <rect x={x} y={900} width={36} height={600} />
          <rect x={x - 60} y={960} width={160} height={20} />
          <rect x={x - 30} y={880} width={100} height={20} />
        </g>
      ))}
      <Floor c="#3a5a40" night={night ?? true} />
    </g>
  );
}

export const World: React.FC<{ id: string; f: number; night?: boolean; lavaRise?: number }> = ({ id, f, night, lavaRise = 0 }) => {
  switch (id) {
    case 'lava':
      return <Lava f={f} night={night} rise={lavaRise} />;
    case 'tycoon':
      return <Tycoon f={f} night={night} />;
    case 'pets':
      return <Pets f={f} night={night} />;
    case 'school':
      return <School f={f} night={night} />;
    case 'escape':
      return <Escape f={f} night={night} />;
    case 'mansion':
      return <Mansion f={f} night={night} />;
    default:
      return <Obby f={f} night={night} />;
  }
};
