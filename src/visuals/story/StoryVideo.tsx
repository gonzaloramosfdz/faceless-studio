// The story short: one shot per sentence, punch-in camera, big outlined captions, sound-synced effects.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import type { Puzzle, Timeline } from '../../core/types';
import type { Actor, Effect } from '../../stories/arcs';
import type { StoryParams } from '../../stories';
import { chunk } from '../Captions';
import { Blocky } from './Blocky';
import { GROUND, H, W, World } from './World';

const SCALE = 6;

function useShot(timeline: Timeline, frame: number) {
  let i = 0;
  for (let k = 0; k < timeline.lines.length; k++) if (frame >= timeline.lines[k].from - 2) i = k;
  const line = timeline.lines[i];
  const next = timeline.lines[i + 1];
  const end = next ? next.from - 2 : timeline.durationInFrames;
  return { i, line, t: frame - line.from + 2, len: Math.max(1, end - line.from) };
}

const Confetti: React.FC<{ t: number }> = ({ t }) => (
  <g>
    {Array.from({ length: 90 }, (_, i) => {
      const x = (i * 97 + Math.sin(i) * 300 + 2000) % W;
      const y = -40 + (t * (9 + (i % 5) * 2) - (i % 13) * 30);
      const c = ['#ff006e', '#ffbe0b', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607'][i % 6];
      return y > -40 && y < H ? <rect key={i} x={x + Math.sin((t + i) / 6) * 30} y={y} width={18} height={30} fill={c} transform={`rotate(${(t * 8 + i * 40) % 360},${x},${y})`} /> : null;
    })}
  </g>
);

const Coins: React.FC<{ t: number }> = ({ t }) => (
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

const Sparkle: React.FC<{ t: number }> = ({ t }) => (
  <g>
    {Array.from({ length: 14 }, (_, i) => {
      const x = 220 + ((i * 173) % 640);
      const y = 800 + ((i * 251) % 700);
      const s = Math.max(0, Math.sin((t + i * 5) / 6)) * 34;
      return <path key={i} d={`M${x},${y - s} L${x + s / 4},${y - s / 4} L${x + s},${y} L${x + s / 4},${y + s / 4} L${x},${y + s} L${x - s / 4},${y + s / 4} L${x - s},${y} L${x - s / 4},${y - s / 4} Z`} fill="#fff8c4" />;
    })}
  </g>
);

const Rain: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <rect width={W} height={H} fill="#0a1a3a" opacity={0.28} />
    {Array.from({ length: 70 }, (_, i) => {
      const x = (i * 151) % W;
      const y = ((t * 38 + i * 97) % (H + 200)) - 100;
      return <rect key={i} x={x} y={y} width={5} height={60} fill="#9ecbff" opacity={0.55} />;
    })}
  </g>
);

const Crowd: React.FC<{ t: number; cheer: boolean }> = ({ t, cheer }) => {
  const people = [0.04, 0.15, 0.86, 0.97];
  const shirts = ['#ff595e', '#1982c4', '#8ac926', '#6a4c93'];
  return (
    <g>
      {people.map((x, i) => (
        <g key={i} transform={`translate(${x * W},${GROUND - 20}) scale(${3.4 * (i % 2 ? -1 : 1)},3.4)`} opacity={0.95}>
          <Blocky look={{ skin: '#e0ac82', shirt: shirts[i], pants: '#22223b', hat: i % 2 ? 'cap' : 'none', hatColor: '#ffbe0b' }} action={cheer ? 'cheer' : 'idle'} face={cheer ? 'happy' : 'neutral'} t={t} phase={i * 11} />
        </g>
      ))}
    </g>
  );
};

export const StoryVideo: React.FC<{ puzzle: Puzzle<StoryParams>; timeline: Timeline }> = ({ puzzle, timeline }) => {
  const frame = useCurrentFrame();
  const p = puzzle.params;
  const { i, line, t, len } = useShot(timeline, frame);
  const beat = p.beats[i];
  const scene = beat.scene;
  const fx = new Set<Effect>(scene.fx ?? []);
  const people = { H: p.hero, R: p.rival, F: p.friend };

  const posOf = (a: Actor) => {
    const k = a.toX === undefined ? 0 : interpolate(t, [0, len], [0, 1], { extrapolateRight: 'clamp' });
    return (a.x + ((a.toX ?? a.x) - a.x) * k) * W;
  };
  const speaker = scene.actors.find((a) => a.who === beat.say);
  const focusX = speaker ? posOf(speaker) : scene.actors.reduce((s, a) => s + posOf(a), 0) / Math.max(1, scene.actors.length);
  const zoomBase = speaker ? 1.14 : 1.05;
  const zoom = interpolate(t, [0, 7, len], [zoomBase + 0.12, zoomBase, zoomBase + 0.05], { extrapolateRight: 'clamp' });
  const shake = fx.has('shake') && t < 24 ? Math.sin(t * 2.7) * 16 * (1 - t / 24) : 0;
  const cx = Math.min(Math.max(focusX, W / (2 * zoom)), W - W / (2 * zoom));
  const camera = `translate(${W / 2 + shake},${1180}) scale(${zoom}) translate(${-cx},${-1180})`;
  const lavaRise = p.world === 'lava' ? i * 6 + (fx.has('lavaRise') ? t * 1.5 : 0) : 0;

  // Captions: short chunks timed by length, speaker lines in yellow under a name tag.
  const parts = chunk(line.text, 18);
  const total = parts.reduce((s, x) => s + x.length, 0);
  const span = line.to - line.from;
  let at = line.from;
  let current = parts[parts.length - 1];
  let currentStart = at;
  for (const part of parts) {
    const l = (part.length / total) * span;
    if (frame < at + l) {
      current = part;
      currentStart = at;
      break;
    }
    at += l;
    currentStart = at;
  }
  const capPop = interpolate(frame - currentStart, [0, 3, 6], [0.7, 1.08, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
  const who = beat.say === 'N' ? null : people[beat.say as 'H' | 'R' | 'F'];
  const flash = fx.has('flash') ? interpolate(t, [0, 10], [0.9, 0], { extrapolateRight: 'clamp' }) : 0;
  const red = fx.has('fail') ? interpolate(t, [0, 6, 30], [0, 0.55, 0.15], { extrapolateRight: 'clamp' }) : 0;
  const popScale = interpolate(t, [0, 5, 9], [0.2, 1.2, 1], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <g transform={camera}>
          <World id={p.world} f={frame} night={scene.night} lavaRise={lavaRise} />
          {fx.has('crowd') && <Crowd t={t} cheer={fx.has('confetti')} />}
          {scene.actors.map((a, k) => {
            const person = people[a.who];
            const x = posOf(a);
            const dir = a.dir ?? (a.x <= 0.5 ? 1 : -1);
            const walking = a.toX !== undefined && (a.action === 'walk' || a.action === 'run' || a.action === 'sneak');
            const d = walking ? Math.sign((a.toX ?? a.x) - a.x) || dir : dir;
            // Falls far enough to read as a fall, but stays in the shot.
            const drop = a.action === 'fall' ? Math.min(240, Math.max(0, t - 10) ** 2 * 0.3) : 0;
            return (
              <g key={k} transform={`translate(${x},${GROUND + 6 + drop}) scale(${SCALE * d},${SCALE})`}>
                <ellipse cx={0} cy={0} rx={22} ry={4} fill="rgba(0,0,0,0.25)" />
                <Blocky look={person.look} action={a.action ?? 'idle'} face={a.face ?? 'neutral'} t={t} crown={a.crown} shadow={a.shadow} phase={k * 17} />
              </g>
            );
          })}
        </g>
        {fx.has('rain') && <Rain t={t} />}
        {fx.has('sparkle') && <Sparkle t={t} />}
        {fx.has('coins') && <Coins t={t} />}
        {fx.has('confetti') && <Confetti t={t} />}
        {fx.has('gift') && (
          <g transform={`translate(540,900) scale(${interpolate(t, [0, 8], [0, 1], { extrapolateRight: 'clamp' })})`}>
            <rect x={-110} y={-90} width={220} height={180} fill="#ff006e" />
            <rect x={-20} y={-90} width={40} height={180} fill="#ffd60a" />
            <rect x={-130} y={-120} width={260} height={50} fill="#ff4d94" />
          </g>
        )}
        <defs>
          <radialGradient id="vig">
            <stop offset="0.55" stopColor="#ff0000" stopOpacity={0} />
            <stop offset="1" stopColor="#ff0000" stopOpacity={1} />
          </radialGradient>
        </defs>
        {red > 0 && <rect width={W} height={H} fill="url(#vig)" opacity={red} />}
        {flash > 0 && <rect width={W} height={H} fill="#fff" opacity={flash} />}
      </svg>

      {/* Hook banner on the first shot */}
      {i === 0 && (
        <div style={{ position: 'absolute', top: 250, left: 60, right: 60, display: 'flex', justifyContent: 'center' }}>
          <div style={{ background: '#fff', color: '#111', fontFamily: 'Inter', fontWeight: 800, fontSize: 54, lineHeight: 1.15, padding: '22px 34px', borderRadius: 22, textAlign: 'center', boxShadow: '0 10px 0 rgba(0,0,0,0.35)', transform: `rotate(-2deg) scale(${popScale})` }}>
            {puzzle.label}
          </div>
        </div>
      )}

      {/* Captions */}
      <div style={{ position: 'absolute', top: i === 0 ? 620 : 470, left: 40, right: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        {who && (
          <div style={{ background: who.look.shirt, color: '#fff', fontFamily: 'Inter', fontWeight: 800, fontSize: 44, padding: '8px 26px', borderRadius: 14, border: '5px solid #111' }}>{who.name}</div>
        )}
        <div
          style={{
            fontFamily: 'Inter',
            fontWeight: 800,
            fontSize: 112,
            lineHeight: 1.05,
            textAlign: 'center',
            color: who ? '#ffd60a' : '#ffffff',
            WebkitTextStroke: "26px #111",
            paintOrder: 'stroke fill',
            transform: `scale(${capPop})`,
            textShadow: '0 8px 0 rgba(0,0,0,0.35)',
          }}
        >
          {current}
        </div>
      </div>

      {(scene.pop || fx.has('go')) && (
        <div style={{ position: 'absolute', top: 820, left: 0, right: 0, textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 170, color: fx.has('go') ? '#06d6a0' : '#ffd60a', WebkitTextStroke: '26px #111', paintOrder: 'stroke fill', transform: `scale(${popScale}) rotate(-4deg)` }}>
          {fx.has('go') ? 'GO!' : scene.pop}
        </div>
      )}
    </AbsoluteFill>
  );
};
