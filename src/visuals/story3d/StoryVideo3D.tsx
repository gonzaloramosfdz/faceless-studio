// The story short in 3D: blocky toy figures in a block world, one camera shot per sentence,
// name tags over heads, chat bubbles for spoken lines and word-by-word captions for the narrator.
import React from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import type { Puzzle, Timeline } from '../../core/types';
import type { Actor, Beat, Effect } from '../../stories/arcs';
import type { Look } from '../../stories/cast';
import type { StoryParams } from '../../stories';
import { chunk } from '../Captions';
import { Avatar, HEAD_TOP } from './Avatar';
import { World3D } from './Worlds3D';
import { Confetti, H, Rain, Sparkle, W } from './fx2d';

const SPAN = 12; // actors stand between x = -6 and x = 6
const FOV = 52;

function useShot(timeline: Timeline, frame: number) {
  let i = 0;
  for (let k = 0; k < timeline.lines.length; k++) if (frame >= timeline.lines[k].from - 2) i = k;
  const line = timeline.lines[i];
  const next = timeline.lines[i + 1];
  const end = next ? next.from - 2 : timeline.durationInFrames;
  return { i, line, t: frame - line.from + 2, len: Math.max(1, end - line.from) };
}

const ease = (k: number) => 1 - (1 - k) ** 3;

/** Where an actor stands at time t in the shot, in world units. */
function placeOf(a: Actor, t: number, len: number) {
  const k = a.toX === undefined ? 0 : ease(Math.min(1, t / len));
  const x = (a.x + ((a.toX ?? a.x) - a.x) * k - 0.5) * SPAN;
  return new THREE.Vector3(x, 0, 0);
}

function facingOf(a: Actor, all: Actor[]) {
  const moving = a.toX !== undefined && a.toX !== a.x && (a.action === 'walk' || a.action === 'run' || a.action === 'sneak');
  if (moving) return Math.sign((a.toX ?? a.x) - a.x) * 1.25;
  const dir = a.dir ?? (a.x <= 0.5 ? 1 : -1);
  return all.length > 1 ? dir * 0.55 : dir * 0.25;
}

interface Cam {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

/** One camera move per shot: close on whoever speaks, wider for narration, a slow push-in, a punch at the cut. */
function cameraFor(beat: Beat, i: number, t: number, len: number, fx: Set<Effect>): Cam {
  const actors = beat.scene.actors;
  const spots = actors.map((a) => placeOf(a, t, len));
  const centre = spots.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, spots.length));
  const sIdx = actors.findIndex((a) => a.who === beat.say);
  const k = Math.min(1, t / Math.max(1, len));
  const punch = interpolate(t, [0, 8], [1.12, 1], { extrapolateRight: 'clamp' });
  const side = i % 2 === 0 ? 1 : -1;
  let target: THREE.Vector3;
  let dist: number;
  let height: number;
  let yaw: number;
  if (sIdx >= 0) {
    // Close-up on the speaker, from the side they face, so the face reads.
    target = spots[sIdx].clone().add(new THREE.Vector3(0, 3.9, 0));
    const face = facingOf(actors[sIdx], actors);
    yaw = face * 0.6 + side * 0.06;
    dist = 13;
    height = 5.2;
  } else if (fx.has('crowd') || fx.has('confetti') || actors.length > 2) {
    target = centre.clone().add(new THREE.Vector3(0, 3.2, 0));
    yaw = side * 0.22;
    dist = 21;
    height = 8.5;
  } else if (actors.length === 2) {
    target = centre.clone().add(new THREE.Vector3(0, 3.3, 0));
    yaw = side * 0.28;
    dist = 18;
    height = 6.5;
  } else {
    target = centre.clone().add(new THREE.Vector3(0, 3.4, 0));
    yaw = side * 0.35;
    const style = i === 0 ? 1 : i % 3;
    dist = [12.5, 11, 15][style];
    height = [5.5, 2.3, 9.5][style];
  }
  if (actors.some((a) => a.action === 'jump' || a.action === 'cheer')) height += 0.6;
  if (actors.length === 1 && actors[0].action === 'fall') {
    // follow the body down to where it lands on its side
    const f = facingOf(actors[0], actors);
    const k2 = Math.min(1, Math.max(0, t - 4) / 14);
    target.add(new THREE.Vector3(-Math.cos(f) * 2.4 * k2, -1.6 * k2, Math.sin(f) * 2.4 * k2));
    // a little higher and further back than a talking shot, so the whole body stays in frame
    dist = Math.max(dist, 15);
    height = Math.max(height, 6) - 1.2 * k2;
  }
  // Slow push-in and drift across the shot.
  dist *= punch * (1 - 0.1 * k);
  yaw += (k - 0.5) * 0.12 * side;
  const pos = new THREE.Vector3(target.x + Math.sin(yaw) * dist, height, target.z + Math.cos(yaw) * dist);
  if (fx.has('shake') && t < 24) {
    const s = (1 - t / 24) * 0.35;
    pos.x += Math.sin(t * 2.7) * s;
    pos.y += Math.cos(t * 3.3) * s;
  }
  return { pos, look: target, fov: FOV };
}

function threeCamera(c: Cam) {
  const cam = new THREE.PerspectiveCamera(c.fov, W / H, 0.1, 400);
  cam.position.copy(c.pos);
  cam.lookAt(c.look);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

/** Screen position of a world point, in pixels. */
function project(cam: THREE.PerspectiveCamera, p: THREE.Vector3) {
  const v = p.clone().project(cam);
  return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, behind: v.z > 1 };
}

const Rig: React.FC<{ cam: Cam }> = ({ cam }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.fov = cam.fov;
  camera.near = 0.1;
  camera.far = 400;
  camera.position.copy(cam.pos);
  camera.lookAt(cam.look);
  camera.updateProjectionMatrix();
  return null;
};

const CROWD_SHIRTS = ['#ff595e', '#1982c4', '#8ac926', '#6a4c93', '#ffca3a', '#f15bb5'];
const crowdLook = (i: number): Look => ({
  skin: ['#f2c7a0', '#c68a5d', '#8d5a3b', '#e0ac82'][i % 4],
  shirt: CROWD_SHIRTS[i % CROWD_SHIRTS.length],
  pants: ['#22223b', '#3d405b', '#264653'][i % 3],
  hat: (['cap', 'none', 'beanie', 'bob', 'spiky', 'headphones'] as const)[i % 6],
  hatColor: ['#ffbe0b', '#111111', '#ff006e', '#3a86ff'][i % 4],
});

const Gift: React.FC<{ t: number; at: THREE.Vector3 }> = ({ t, at }) => {
  const s = interpolate(t, [0, 8, 12], [0, 1.15, 1], { extrapolateRight: 'clamp' });
  return (
    <group position={[at.x + (at.x > 0 ? -2.4 : 2.4), 0.8 * s + Math.sin(t / 8) * 0.1, 1.2]} scale={s * 0.65} rotation={[0, t / 30, 0]}>
      <mesh castShadow>
        <boxGeometry args={[2.4, 2.4, 2.4]} />
        <meshStandardMaterial color="#ff006e" roughness={0.4} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.5, 2.45, 2.45]} />
        <meshStandardMaterial color="#ffd60a" roughness={0.3} />
      </mesh>
      <mesh>
        <boxGeometry args={[2.45, 2.45, 0.5]} />
        <meshStandardMaterial color="#ffd60a" roughness={0.3} />
      </mesh>
    </group>
  );
};

const gold = new THREE.MeshStandardMaterial({ color: '#f9c80e', metalness: 0.35, roughness: 0.3, emissive: '#7a5c00', emissiveIntensity: 0.35 });
const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 24);

/** Gold coins raining down around (never in front of) the character, spinning as they fall. */
const Coins3D: React.FC<{ t: number; at: THREE.Vector3 }> = ({ t, at }) => (
  <group position={[at.x, 0, at.z]}>
    {Array.from({ length: 18 }, (_, n) => {
      const r = (k: number) => ((Math.sin(n * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
      const tt = t - n * 1.6;
      if (tt < 0) return null;
      const y = 11 - tt * (0.28 + r(1) * 0.12);
      if (y < 0.4) return null;
      const side = n % 2 ? 1 : -1;
      return (
        <group key={n} position={[side * (2 + r(2) * 3), y, -0.8 - r(3) * 2.5]} rotation={[0, tt * 0.25 + n, 0]}>
          <mesh geometry={coinGeo} material={gold} castShadow rotation={[Math.PI / 2, 0, 0]} />
        </group>
      );
    })}
  </group>
);

const stroke = (px: number, color = '#111') => ({ WebkitTextStroke: `${px}px ${color}`, paintOrder: 'stroke fill' as const });

export const StoryVideo3D: React.FC<{ puzzle: Puzzle<StoryParams>; timeline: Timeline }> = ({ puzzle, timeline }) => {
  const frame = useCurrentFrame();
  const p = puzzle.params;
  const { i, line, t, len } = useShot(timeline, frame);
  const beat = p.beats[i];
  const scene = beat.scene;
  const fx = new Set<Effect>(scene.fx ?? []);
  const people = { H: p.hero, R: p.rival, F: p.friend };
  const lavaRise = p.world === 'lava' ? i * 0.12 + (fx.has('lavaRise') ? t * 0.025 : 0) : 0;

  const cam = cameraFor(beat, i, t, len, fx);
  const cam3 = threeCamera(cam);

  // Caption timing: short chunks sized by length, and the word being said inside the chunk.
  const parts = chunk(line.text, beat.say === 'N' ? 16 : 30);
  const total = parts.reduce((s, x) => s + x.length, 0);
  const span = Math.max(1, line.to - line.from);
  let at = line.from;
  let current = parts[parts.length - 1];
  let currentStart = at;
  let currentLen = 1;
  for (const part of parts) {
    const l = (part.length / total) * span;
    currentLen = l;
    if (frame < at + l) {
      current = part;
      currentStart = at;
      break;
    }
    at += l;
    currentStart = at;
  }
  const words = current.split(' ');
  const wordAt = Math.min(words.length - 1, Math.floor(((frame - currentStart) / Math.max(1, currentLen)) * words.length));
  const capPop = interpolate(frame - currentStart, [0, 3, 6], [0.75, 1.08, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
  const speaking = beat.say !== 'N';
  const flash = fx.has('flash') ? interpolate(t, [0, 10], [0.9, 0], { extrapolateRight: 'clamp' }) : 0;
  const red = fx.has('fail') ? interpolate(t, [0, 6, 30], [0, 0.5, 0.12], { extrapolateRight: 'clamp' }) : 0;
  const popScale = interpolate(t, [0, 5, 9], [0.2, 1.2, 1], { extrapolateRight: 'clamp' });

  const actors = scene.actors.map((a, k) => ({ a, k, at: placeOf(a, t, len), person: people[a.who] }));
  const tags = actors
    .map(({ a, at: spot, person }) => {
      const lift = new THREE.Vector3(0, HEAD_TOP + (a.crown ? 1.2 : 0.5), 0);
      if (a.action === 'fall') {
        const f = facingOf(a, scene.actors);
        const k2 = Math.min(1, Math.max(0, t - 4) / 14);
        lift.set(-Math.cos(f) * 4.6 * k2, HEAD_TOP + 0.5 - 3.6 * k2, Math.sin(f) * 4.6 * k2);
      }
      const head = project(cam3, spot.clone().add(lift));
      return { a, person, head };
    })
    .filter((x) => !x.head.behind && x.head.x > -100 && x.head.x < W + 100);
  const speakerTag = tags.find((x) => x.a.who === beat.say);

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <ThreeCanvas
        width={W}
        height={H}
        shadows
        gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true }}
        camera={{ fov: FOV, position: [0, 5, 14], near: 0.1, far: 400 }}
      >
        <Rig cam={cam} />
        <World3D id={p.world} f={frame} night={scene.night} lavaRise={lavaRise} />
        {fx.has('crowd') &&
          Array.from({ length: 7 }, (_, n) => (
            <Avatar
              key={`c${n}`}
              look={crowdLook(n + i)}
              action={fx.has('confetti') ? 'cheer' : n % 3 === 0 ? 'point' : 'idle'}
              face={fx.has('confetti') ? 'happy' : 'neutral'}
              t={t}
              phase={n * 13}
              position={[-12 + n * 4 + (n % 2) * 0.8, 0, -5.5 - (n % 3) * 1.4]}
              facing={(n - 3) * -0.12}
              scale={0.92}
            />
          ))}
        {actors.map(({ a, k, at: spot, person }) => (
          <Avatar
            key={k}
            look={person.look}
            action={a.action ?? 'idle'}
            face={a.face ?? 'neutral'}
            t={t}
            phase={k * 17}
            crown={a.crown}
            shadow={a.shadow}
            position={[spot.x, spot.y, spot.z]}
            facing={facingOf(a, scene.actors)}
            talking={a.who === beat.say}
          />
        ))}
        {fx.has('gift') && <Gift t={t} at={actors[0]?.at ?? new THREE.Vector3()} />}
        {fx.has('coins') && <Coins3D t={t} at={actors[0]?.at ?? new THREE.Vector3()} />}
      </ThreeCanvas>

      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
        {fx.has('rain') && <Rain t={t} />}
        {fx.has('sparkle') && <Sparkle t={t} />}
        {fx.has('confetti') && <Confetti t={t} />}
        <defs>
          <radialGradient id="vig">
            <stop offset="0.55" stopColor="#ff0000" stopOpacity={0} />
            <stop offset="1" stopColor="#ff0000" stopOpacity={1} />
          </radialGradient>
          <radialGradient id="dark">
            <stop offset="0.6" stopColor="#000" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.45} />
          </radialGradient>
        </defs>
        {red > 0 && <rect width={W} height={H} fill="url(#vig)" opacity={red} />}
        {flash > 0 && <rect width={W} height={H} fill="#fff" opacity={flash} />}
      </svg>

      {/* Name tags over every head, like in the game */}
      {tags.map(({ a, person, head }) =>
        a.shadow ? null : (
          <div key={a.who} style={{ position: 'absolute', left: head.x - 300, top: head.y - 52, width: 600, textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 42, color: '#fff', ...stroke(9, 'rgba(0,0,0,0.85)') }}>
            {person.name}
          </div>
        ),
      )}

      {/* Chat bubble over whoever is talking */}
      {speaking && speakerTag && (
        <div
          style={{
            position: 'absolute',
            left: Math.min(W - 70 - 420, Math.max(70, speakerTag.head.x - 420)),
            top: Math.max(300, speakerTag.head.y - 70),
            width: 840,
            display: 'flex',
            justifyContent: 'center',
            transform: `translateY(-100%) scale(${capPop})`,
            transformOrigin: 'bottom center',
          }}
        >
          <div style={{ background: '#ffffff', color: '#141414', fontFamily: 'Inter', fontWeight: 800, fontSize: 64, lineHeight: 1.12, padding: '22px 34px', borderRadius: 34, textAlign: 'center', boxShadow: '0 8px 0 rgba(0,0,0,0.28)', position: 'relative', maxWidth: 820 }}>
            {current}
            <div style={{ position: 'absolute', left: '50%', bottom: -22, marginLeft: -22, width: 0, height: 0, borderLeft: '22px solid transparent', borderRight: '22px solid transparent', borderTop: '24px solid #ffffff' }} />
          </div>
        </div>
      )}

      {/* Narrator captions, word by word, in the lower middle */}
      {(!speaking || !speakerTag) && (
        <div style={{ position: 'absolute', top: 1180, left: 40, right: 40, textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 104, lineHeight: 1.08, transform: `scale(${capPop})`, textShadow: '0 8px 0 rgba(0,0,0,0.4)' }}>
          {words.map((w, n) => (
            <span key={n} style={{ color: n === wordAt ? '#ffd60a' : '#ffffff', ...stroke(22) }}>
              {w}
              {n < words.length - 1 ? ' ' : ''}
            </span>
          ))}
        </div>
      )}

      {/* Hook banner on the first shot */}
      {i === 0 && (
        <div style={{ position: 'absolute', top: 210, left: 60, right: 60, display: 'flex', justifyContent: 'center' }}>
          <div style={{ background: '#ffd60a', color: '#111', fontFamily: 'Inter', fontWeight: 800, fontSize: 58, lineHeight: 1.12, padding: '22px 34px', borderRadius: 22, textAlign: 'center', border: '7px solid #111', boxShadow: '0 10px 0 rgba(0,0,0,0.35)', transform: `rotate(-2deg) scale(${popScale})` }}>
            {puzzle.label}
          </div>
        </div>
      )}

      {(scene.pop || fx.has('go')) && (
        <div style={{ position: 'absolute', top: 700, left: 0, right: 0, textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 170, color: fx.has('go') ? '#06d6a0' : '#ffd60a', ...stroke(26), transform: `scale(${popScale}) rotate(-4deg)` }}>
          {fx.has('go') ? 'GO!' : scene.pop}
        </div>
      )}
    </AbsoluteFill>
  );
};
