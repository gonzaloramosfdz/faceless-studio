// An original blocky toy figure in 3D: rounded plastic blocks for the head, body, arms and legs,
// with a painted face. Built from our own geometry, no game assets.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Action, Face } from '../../stories/arcs';
import type { Look } from '../../stories/cast';
import { face as faceTexture } from './textures';

const geo = {
  head: new RoundedBoxGeometry(1.25, 1.2, 1.2, 4, 0.3),
  torso: new RoundedBoxGeometry(2, 2, 1, 3, 0.1),
  limb: new RoundedBoxGeometry(0.98, 2, 0.98, 3, 0.1),
  facePlane: new THREE.PlaneGeometry(1.15, 1.15),
  hairTop: new RoundedBoxGeometry(1.4, 0.48, 1.38, 4, 0.22),
  hairBack: new RoundedBoxGeometry(1.42, 1.15, 0.8, 4, 0.22),
};

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...extra });

interface Pose {
  armL: [number, number];
  armR: [number, number];
  legL: number;
  legR: number;
  head: [number, number, number];
  lift: number;
  lean: number;
  turn: number;
  roll: number;
}

const still = (): Pose => ({ armL: [0, 0.06], armR: [0, -0.06], legL: 0, legR: 0, head: [0, 0, 0], lift: 0, lean: 0, turn: 0, roll: 0 });

const ease = (k: number) => 1 - (1 - k) ** 3;

/** Joint angles for an action at frame t. armL is the arm on the figure's left side of the screen (+x). */
export function pose(action: Action, t: number): Pose {
  const p = still();
  const breathe = Math.sin(t / 18) * 0.03;
  p.lift = breathe;
  switch (action) {
    case 'walk': {
      const s = Math.sin(t * 0.32);
      p.legL = s * 0.6;
      p.legR = -s * 0.6;
      p.armL[0] = -s * 0.55;
      p.armR[0] = s * 0.55;
      p.lift = Math.abs(Math.cos(t * 0.32)) * 0.12;
      break;
    }
    case 'run': {
      const s = Math.sin(t * 0.5);
      p.legL = s * 1.0;
      p.legR = -s * 1.0;
      p.armL[0] = -s * 1.0;
      p.armR[0] = s * 1.0;
      p.lean = 0.18;
      p.lift = Math.abs(Math.cos(t * 0.5)) * 0.3;
      break;
    }
    case 'sneak': {
      const s = Math.sin(t * 0.2);
      p.legL = s * 0.4 - 0.3;
      p.legR = -s * 0.4 - 0.3;
      p.armL = [-0.9, 0.15];
      p.armR = [-0.9, -0.15];
      p.lean = 0.3;
      p.lift = -0.25;
      break;
    }
    case 'jump': {
      const c = (t % 26) / 26;
      const air = Math.max(0, Math.sin(c * Math.PI));
      p.lift = air * 1.8;
      p.armL = [-0.3, 2.6 * air + 0.1];
      p.armR = [-0.3, -2.6 * air - 0.1];
      p.legL = -0.5 * air;
      p.legR = 0.3 * air;
      break;
    }
    case 'cheer': {
      const w = Math.sin(t * 0.45) * 0.3;
      p.armL = [0, 2.7 + w];
      p.armR = [0, -2.7 + w];
      p.lift = Math.max(0, Math.sin(t * 0.35)) * 0.5;
      p.head[0] = -0.12;
      break;
    }
    case 'sad': {
      p.head[0] = 0.38;
      p.lean = 0.1;
      p.armL = [0.05, 0.02];
      p.armR = [0.05, -0.02];
      p.lift = -0.05 + Math.sin(t / 30) * 0.02;
      break;
    }
    case 'fall': {
      const f = Math.sin(t * 0.6);
      p.armL = [-1.2 + f * 0.6, 2.2];
      p.armR = [-1.2 - f * 0.6, -2.2];
      p.legL = f * 0.8;
      p.legR = -f * 0.8;
      // topples onto its side and lies there, arms and legs flailing
      p.roll = 1.4 * ease(Math.min(1, Math.max(0, t - 4) / 14));
      p.lift = p.roll > 0 ? 0.5 * Math.sin(p.roll) : 0;
      break;
    }
    case 'point':
      p.armL = [-1.55, 0.05];
      p.head[1] = 0;
      break;
    case 'shock': {
      const k = Math.min(1, t / 6);
      p.armL = [-0.35, 2.2 * k];
      p.armR = [-0.35, -2.2 * k];
      p.lean = -0.15 * k;
      p.lift = Math.max(0, Math.sin((t / 10) * Math.PI)) * (t < 10 ? 0.6 : 0);
      break;
    }
    case 'angry': {
      const s = Math.sin(t * 0.9);
      p.armL = [-0.25, 0.4];
      p.armR = [-0.25, -0.4];
      p.roll = s * 0.06;
      p.legL = Math.max(0, Math.sin(t * 0.45)) * -0.6;
      p.lean = 0.08;
      break;
    }
    case 'dance': {
      const s = Math.sin(t * 0.4);
      const c = Math.cos(t * 0.4);
      p.armL = [-0.4, 1.4 + s * 1.2];
      p.armR = [-0.4, -1.4 + s * 1.2];
      p.legL = c * 0.5;
      p.legR = -c * 0.5;
      p.turn = s * 0.5;
      p.lift = Math.abs(c) * 0.3;
      p.roll = s * 0.1;
      break;
    }
    case 'think':
      p.armR = [-2.5, 0.35];
      p.armL = [-0.6, 0.25];
      p.head = [0.1, 0, 0.16];
      break;
    case 'laugh': {
      const b = Math.abs(Math.sin(t * 0.6));
      p.armL = [-0.9, 0.2];
      p.armR = [-0.9, -0.2];
      p.lean = -0.2 - b * 0.08;
      p.lift = b * 0.12;
      p.head[0] = -0.3;
      break;
    }
    default:
      p.armL[1] = 0.06 + Math.sin(t / 22) * 0.04;
      p.armR[1] = -0.06 - Math.sin(t / 22) * 0.04;
  }
  return p;
}

const Hat: React.FC<{ look: Look; m: (c: string) => THREE.Material }> = ({ look, m }) => {
  const c = look.hatColor;
  switch (look.hat) {
    case 'cap':
      return (
        <group position={[0, 0.42, 0]}>
          <mesh castShadow material={m(c)}>
            <sphereGeometry args={[0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh castShadow position={[0, 0.02, 0.68]} material={m(c)}>
            <boxGeometry args={[1.1, 0.08, 0.6]} />
          </mesh>
        </group>
      );
    case 'spiky':
      return (
        <group position={[0, 0.5, 0]}>
          {[[-0.35, 0, 0.2], [0, 0.1, 0.25], [0.35, 0, 0.2], [-0.2, 0.05, -0.25], [0.2, 0.05, -0.25], [0, 0.15, 0]].map(([x, y, z], i) => (
            <mesh key={i} castShadow position={[x, y + 0.2, z]} rotation={[z * 0.8, 0, -x * 0.9]} material={m(c)}>
              <coneGeometry args={[0.26, 0.7, 4]} />
            </mesh>
          ))}
          <mesh castShadow position={[0, 0, 0]} material={m(c)}>
            <boxGeometry args={[1.3, 0.3, 1.25]} />
          </mesh>
        </group>
      );
    case 'beanie':
      return (
        <group position={[0, 0.3, 0]}>
          <mesh castShadow material={m(c)}>
            <sphereGeometry args={[0.74, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh castShadow material={m(c)}>
            <cylinderGeometry args={[0.76, 0.76, 0.28, 24]} />
          </mesh>
        </group>
      );
    case 'tophat':
      return (
        <group position={[0, 0.6, 0]}>
          <mesh castShadow material={m(c)}>
            <cylinderGeometry args={[0.95, 0.95, 0.08, 28]} />
          </mesh>
          <mesh castShadow position={[0, 0.55, 0]} material={m(c)}>
            <cylinderGeometry args={[0.58, 0.58, 1.1, 28]} />
          </mesh>
          <mesh position={[0, 0.15, 0]} material={m('#c1121f')}>
            <cylinderGeometry args={[0.6, 0.6, 0.18, 28]} />
          </mesh>
        </group>
      );
    case 'headphones':
      return (
        <group>
          <mesh castShadow position={[0, 0.45, 0]} rotation={[0, 0, 0]} material={m(c)}>
            <torusGeometry args={[0.72, 0.08, 8, 24, Math.PI]} />
          </mesh>
          {[-0.7, 0.7].map((x) => (
            <mesh key={x} castShadow position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m(c)}>
              <cylinderGeometry args={[0.3, 0.3, 0.22, 20]} />
            </mesh>
          ))}
        </group>
      );
    case 'bob':
      return (
        <group>
          <mesh castShadow geometry={geo.hairTop} position={[0, 0.44, -0.02]} material={m(c)} />
          <mesh castShadow geometry={geo.hairBack} position={[0, -0.12, -0.3]} material={m(c)} />
        </group>
      );
    case 'bun':
      return (
        <group>
          <mesh castShadow geometry={geo.hairTop} position={[0, 0.44, -0.02]} material={m(c)} />
          <mesh castShadow position={[0, 0.9, -0.25]} material={m(c)}>
            <sphereGeometry args={[0.38, 18, 14]} />
          </mesh>
        </group>
      );
    case 'horns':
      return (
        <group position={[0, 0.55, 0]}>
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} castShadow position={[x, 0.2, 0]} rotation={[0, 0, -x * 0.9]} material={m('#d00000')}>
              <coneGeometry args={[0.16, 0.6, 12]} />
            </mesh>
          ))}
        </group>
      );
    default:
      return null;
  }
};

export interface AvatarProps {
  look: Look;
  action: Action;
  face: Face;
  t: number;
  phase?: number;
  crown?: boolean;
  shadow?: boolean;
  position?: [number, number, number];
  facing?: number;
  scale?: number;
  /** Speaking this shot: adds a head bob and a hand gesture to calm poses. */
  talking?: boolean;
}

export const Avatar: React.FC<AvatarProps> = ({ look, action, face, t, phase = 0, crown, shadow, position = [0, 0, 0], facing = 0, scale = 1, talking }) => {
  const tt = t + phase;
  const p = pose(action, tt);
  if (talking && (action === 'idle' || action === 'sad' || action === 'angry' || action === 'point')) {
    p.head[0] += Math.sin(tt * 0.55) * 0.07;
    p.head[1] += Math.sin(tt * 0.21) * 0.12;
    if (action !== 'point') p.armL = [-0.55 + Math.sin(tt * 0.35) * 0.3, p.armL[1] + 0.15];
  }
  const blink = (tt % 97) < 4;
  const tone = (c: string) => (shadow ? '#141414' : c);
  const mats = useMemo(() => {
    const cache = new Map<string, THREE.Material>();
    return (c: string) => {
      const key = tone(c);
      if (!cache.has(key)) cache.set(key, mat(key));
      return cache.get(key)!;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shadow]);
  const faceMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: faceTexture(face, blink), transparent: true, depthWrite: false }),
    [face, blink],
  );
  const skin = look.skin;
  return (
    <group position={position} rotation={[0, facing + p.turn, 0]} scale={scale}>
      <group position={[0, p.lift, 0]} rotation={[p.lean, 0, p.roll]}>
        {/* legs */}
        <group position={[0.5, 2, 0]} rotation={[p.legL, 0, 0]}>
          <mesh castShadow geometry={geo.limb} material={mats(look.pants)} position={[0, -1, 0]} />
        </group>
        <group position={[-0.5, 2, 0]} rotation={[p.legR, 0, 0]}>
          <mesh castShadow geometry={geo.limb} material={mats(look.pants)} position={[0, -1, 0]} />
        </group>
        {/* torso */}
        <mesh castShadow geometry={geo.torso} material={mats(look.shirt)} position={[0, 3, 0]} />
        {/* arms: sleeve on top, skin hand below */}
        <group position={[1.5, 3.92, 0]} rotation={[p.armL[0], 0, p.armL[1]]}>
          <mesh castShadow geometry={geo.limb} material={mats(skin)} position={[0, -0.95, 0]} />
          <mesh castShadow material={mats(look.shirt)} position={[0, -0.42, 0]}>
            <boxGeometry args={[1.02, 0.9, 1.02]} />
          </mesh>
        </group>
        <group position={[-1.5, 3.92, 0]} rotation={[p.armR[0], 0, p.armR[1]]}>
          <mesh castShadow geometry={geo.limb} material={mats(skin)} position={[0, -0.95, 0]} />
          <mesh castShadow material={mats(look.shirt)} position={[0, -0.42, 0]}>
            <boxGeometry args={[1.02, 0.9, 1.02]} />
          </mesh>
        </group>
        {/* head */}
        <group position={[0, 4.62, 0]} rotation={p.head}>
          <mesh castShadow geometry={geo.head} material={mats(skin)} />
          {!shadow && <mesh geometry={geo.facePlane} material={faceMat} position={[0, -0.02, 0.605]} />}
          {shadow && (
            <>
              {[-0.24, 0.24].map((x) => (
                <mesh key={x} position={[x, 0.08, 0.61]}>
                  <circleGeometry args={[0.09, 16]} />
                  <meshBasicMaterial color="#ff2d2d" />
                </mesh>
              ))}
            </>
          )}
          <Hat look={look} m={mats} />
          {crown && (
            <group position={[0, 0.78, 0]}>
              <mesh castShadow material={mat('#ffd60a', { metalness: 0.6, roughness: 0.25, emissive: '#5a4300' })}>
                <cylinderGeometry args={[0.62, 0.55, 0.36, 8, 1, true]} />
              </mesh>
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2;
                return (
                  <mesh key={i} position={[Math.sin(a) * 0.6, 0.3, Math.cos(a) * 0.6]} material={mat('#ffd60a', { metalness: 0.6, roughness: 0.25, emissive: '#5a4300' })}>
                    <coneGeometry args={[0.1, 0.28, 6]} />
                  </mesh>
                );
              })}
            </group>
          )}
        </group>
      </group>
    </group>
  );
};

/** Height of the top of the head above the feet, for name tags and speech bubbles. */
export const HEAD_TOP = 5.4;
