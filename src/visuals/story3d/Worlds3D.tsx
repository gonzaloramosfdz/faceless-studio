// The seven story worlds, built in 3D from plain blocks. Actors stand on y = 0 between x = -9 and x = 9.
// Everything is our own geometry and colours, no game assets or logos.
import React from 'react';
import * as THREE from 'three';
import { belt, egg, lava, sign, sky, studs, tiles } from './textures';

type V3 = [number, number, number];

const matCache = new Map<string, THREE.MeshStandardMaterial>();
const m = (color: string, emissive?: string, ei = 1) => {
  const key = `${color}-${emissive}-${ei}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, emissive: emissive ?? '#000000', emissiveIntensity: ei }));
  }
  return matCache.get(key)!;
};

/** A plastic block. */
export const B: React.FC<{ p: V3; s: V3; c: string; e?: string; ei?: number; r?: V3; shadow?: boolean }> = ({ p, s, c, e, ei, r, shadow = true }) => (
  <mesh position={p} rotation={r} castShadow={shadow} receiveShadow material={m(c, e, ei)}>
    <boxGeometry args={s} />
  </mesh>
);

const Floor: React.FC<{ color: string; size?: number; y?: number; tex?: THREE.Texture }> = ({ color, size = 120, y = 0, tex }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
    <planeGeometry args={[size, size]} />
    <meshStandardMaterial map={tex ?? studs(color, size / 2)} roughness={0.7} />
  </mesh>
);

const Tree: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <B p={[0, 2, 0]} s={[1, 4, 1]} c="#7a4b2a" />
    <B p={[0, 5, 0]} s={[4, 2.4, 4]} c="#3c9a3c" />
    <B p={[0, 6.8, 0]} s={[2.6, 1.6, 2.6]} c="#4fb34f" />
  </group>
);

const Cloud: React.FC<{ p: V3; f: number }> = ({ p, f }) => (
  <group position={[p[0] + Math.sin(f / 200 + p[2]) * 2, p[1], p[2]]}>
    <B p={[0, 0, 0]} s={[6, 1.6, 3]} c="#ffffff" shadow={false} />
    <B p={[1.2, 1, 0]} s={[3.4, 1.4, 2.6]} c="#ffffff" shadow={false} />
  </group>
);

const Stars: React.FC = () => (
  <group>
    {Array.from({ length: 80 }, (_, i) => {
      const a = (i * 137.5 * Math.PI) / 180;
      const x = Math.cos(a) * (40 + (i % 7) * 9);
      const y = 18 + ((i * 53) % 50);
      return (
        <mesh key={i} position={[x, y, -90 + (i % 5) * 4]}>
          <boxGeometry args={[0.35, 0.35, 0.35]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      );
    })}
    <mesh position={[22, 38, -95]}>
      <sphereGeometry args={[5, 24, 16]} />
      <meshBasicMaterial color="#f4f1de" />
    </mesh>
  </group>
);

export interface WorldLook {
  skyTop: string;
  skyBottom: string;
  fog: string;
  sun: number;
  ambient: number;
  indoor?: boolean;
}

export function worldLook(id: string, night?: boolean): WorldLook {
  if (night && id !== 'escape' && id !== 'school') return { skyTop: '#060b24', skyBottom: '#243b6b', fog: '#1a2550', sun: 0.6, ambient: 0.55 };
  switch (id) {
    case 'lava':
      return { skyTop: '#2b0a05', skyBottom: '#ff7b1c', fog: '#7a2a10', sun: 1.6, ambient: 0.8 };
    case 'school':
      return { skyTop: '#f3e9d2', skyBottom: '#f3e9d2', fog: '#f3e9d2', sun: 1.7, ambient: 1.1, indoor: true };
    case 'escape':
      return { skyTop: '#05060a', skyBottom: '#141826', fog: '#0b0d14', sun: 0.45, ambient: 0.45, indoor: true };
    case 'pets':
      return { skyTop: '#7cc6ff', skyBottom: '#e6f6ff', fog: '#cfeeff', sun: 2.4, ambient: 1.0 };
    case 'mansion':
      return { skyTop: '#140c2b', skyBottom: '#6b3f8f', fog: '#3a2a55', sun: 0.9, ambient: 0.75 };
    default:
      return { skyTop: '#3d9bff', skyBottom: '#d6efff', fog: '#cde8ff', sun: 2.4, ambient: 1.0 };
  }
}

const Obby: React.FC<{ f: number }> = ({ f }) => {
  const colors = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#007aff', '#af52de', '#ff2d55'];
  return (
    <group>
      {/* the stage the actors stand on, floating in the sky */}
      <B p={[0, -1.5, 2]} s={[30, 3, 34]} c="#9aa0a6" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 2]} receiveShadow>
        <planeGeometry args={[30, 34]} />
        <meshStandardMaterial map={studs('#a3a9b0', 15)} roughness={0.7} />
      </mesh>
      {/* checkpoint pad */}
      <B p={[10, 0.15, -6]} s={[4, 0.3, 4]} c="#2ecc71" e="#0b5" ei={0.4} />
      {/* path of jumps into the distance, rising */}
      {Array.from({ length: 14 }, (_, i) => {
        const x = Math.sin(i * 1.3) * 10;
        const z = -12 - i * 5.5;
        const y = -1 + i * 1.6 + Math.sin(f / 20 + i) * (i % 3 === 0 ? 0.8 : 0);
        const kill = i % 4 === 2;
        return (
          <group key={i} rotation={[0, i % 5 === 3 ? f / 40 : 0, 0]} position={[x, y, z]}>
            <B p={[0, 0, 0]} s={[kill ? 6 : 3.2, 0.8, 3.2]} c={kill ? '#ff1f1f' : colors[i % colors.length]} e={kill ? '#ff0000' : undefined} ei={kill ? 0.9 : 1} />
          </group>
        );
      })}
      {/* the tower */}
      <group position={[-16, 0, -70]}>
        {Array.from({ length: 10 }, (_, i) => (
          <B key={i} p={[0, i * 5 + 2.5, 0]} s={[12 - i * 0.6, 5, 12 - i * 0.6]} c={colors[i % colors.length]} />
        ))}
        <B p={[0, 53, 0]} s={[2, 4, 2]} c="#ffd60a" e="#ffb703" ei={0.6} />
      </group>
      {[[-30, 30, -80], [25, 24, -70], [0, 36, -100], [40, 40, -110]].map((p, i) => <Cloud key={i} p={p as V3} f={f} />)}
    </group>
  );
};

const Lava: React.FC<{ f: number; rise: number }> = ({ f, rise }) => {
  const tex = lava();
  tex.offset.set(f / 900, f / 1400);
  return (
    <group>
      <B p={[0, -2, 0]} s={[20, 4, 16]} c="#3b3b3b" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[20, 16]} />
        <meshStandardMaterial map={studs('#454545', 10)} roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.4 + rise, 0]}>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial map={tex} emissive="#ff3d00" emissiveMap={tex} emissiveIntensity={1.4} roughness={0.9} />
      </mesh>
      {[[-14, -14, 3], [12, -20, 4], [-6, -32, 5], [20, -40, 3], [-24, -46, 6], [4, -60, 4]].map(([x, z, h], i) => (
        <B key={i} p={[x, h / 2 - 1, z]} s={[4, h + 2, 4]} c={i % 2 ? '#2f2f2f' : '#4a3a35'} />
      ))}
      {Array.from({ length: 30 }, (_, i) => {
        const y = ((f * (0.05 + (i % 5) * 0.01) + i * 1.7) % 14) - 1;
        return (
          <mesh key={i} position={[((i * 37) % 40) - 20 + Math.sin(f / 30 + i) * 0.6, y, -4 - ((i * 23) % 30)]}>
            <boxGeometry args={[0.25, 0.25, 0.25]} />
            <meshBasicMaterial color={i % 2 ? '#ffb703' : '#ff5400'} />
          </mesh>
        );
      })}
      <pointLight position={[0, 2, 4]} intensity={60} distance={30} color="#ff6a00" />
    </group>
  );
};

const Tycoon: React.FC<{ f: number }> = ({ f }) => {
  const t = belt();
  t.offset.y = -f / 40;
  return (
    <group>
      <Floor color="#5cb85c" />
      <B p={[0, 0.1, -7]} s={[30, 0.2, 9]} c="#4d4d4d" />
      {/* conveyor */}
      <mesh position={[0, 1, -8]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <boxGeometry args={[2, 24, 2.4]} />
        <meshStandardMaterial map={t} />
      </mesh>
      {[-8, -2, 4].map((x, i) => (
        <group key={i} position={[x, 0, -8]}>
          <B p={[0, 4.2, 0]} s={[2.4, 2.2, 2.4]} c="#6c757d" />
          <B p={[0, 3, 0]} s={[1.2, 0.6, 1.2]} c="#343a40" />
          {[0, 1, 2].map((k) => {
            const life = ((f + k * 14 + i * 7) % 42) / 42;
            const y = life < 0.3 ? 2.8 - life * 4 : 2.2;
            const x2 = life < 0.3 ? 0 : (life - 0.3) * 14;
            return (
              <group key={k} position={[x2, y, 0]}>
                <mesh castShadow material={m('#f4a261')}>
                  <cylinderGeometry args={[0.55, 0.55, 0.14, 20]} />
                </mesh>
                <mesh position={[0, 0.08, 0]} material={m('#ffd166')}>
                  <cylinderGeometry args={[0.46, 0.46, 0.04, 20]} />
                </mesh>
                {[[0.2, 0.1], [-0.18, 0.15], [0, -0.22]].map(([a, b], q) => (
                  <mesh key={q} position={[a, 0.11, b]} material={m('#d62828')}>
                    <cylinderGeometry args={[0.09, 0.09, 0.03, 10]} />
                  </mesh>
                ))}
              </group>
            );
          })}
        </group>
      ))}
      <B p={[12.5, 2, -8]} s={[2, 4, 3]} c="#2a9d8f" />
      {/* buy buttons */}
      {[[-9, '$100'], [-3, '$500'], [3, '$1K'], [9, '$10K']].map(([x, label], i) => (
        <group key={i} position={[x as number, 0, -3.5]}>
          <B p={[0, 0.2, 0]} s={[3, 0.4, 2]} c={i === 3 ? '#e63946' : '#2ecc71'} e={i === 3 ? '#700' : '#063'} ei={0.4} />
          <mesh position={[0, 2.2, 0]}>
            <planeGeometry args={[2.6, 1.3]} />
            <meshBasicMaterial map={sign(label as string, '#111111', '#7CFC00')} />
          </mesh>
        </group>
      ))}
      {/* walls of the plot */}
      <B p={[0, 3, -12]} s={[30, 6, 1]} c="#e9ecef" />
      <B p={[-15, 3, -7]} s={[1, 6, 10]} c="#dee2e6" />
      <B p={[15, 3, -7]} s={[1, 6, 10]} c="#dee2e6" />
      <Tree p={[-22, 0, -20]} />
      <Tree p={[24, 0, -24]} s={1.2} />
      {[[-30, 30, -80], [25, 24, -70]].map((p, i) => <Cloud key={i} p={p as V3} f={f} />)}
    </group>
  );
};

const Pets: React.FC<{ f: number }> = ({ f }) => (
  <group>
    <Floor color="#6ccf5f" />
    {[[-16, -14], [-24, -26], [18, -16], [26, -30], [-6, -40], [10, -44], [-34, -40]].map(([x, z], i) => <Tree key={i} p={[x, 0, z]} s={1 + (i % 3) * 0.2} />)}
    {/* eggs on stands */}
    {[[-6, '#ffd6e0', '#ff8fab'], [0, '#caf0f8', '#48cae4'], [6, '#fff3b0', '#ffb703']].map(([x, base, spot], i) => (
      <group key={i} position={[x as number, 0, -9]}>
        <B p={[0, 0.6, 0]} s={[3, 1.2, 3]} c="#adb5bd" />
        <mesh position={[0, 2.9 + Math.sin(f / 15 + i) * 0.15, 0]} rotation={[0, f / 50, Math.sin(f / 9 + i) * 0.08]} scale={[1, 1.3, 1]} castShadow>
          <sphereGeometry args={[1.3, 32, 24]} />
          <meshStandardMaterial map={egg(base as string, spot as string)} roughness={0.35} emissive={spot as string} emissiveIntensity={0.15} />
        </mesh>
      </group>
    ))}
    {/* fence */}
    {Array.from({ length: 13 }, (_, i) => <B key={i} p={[-18 + i * 3, 0.9, -15]} s={[0.4, 1.8, 0.4]} c="#f8f9fa" />)}
    <B p={[0, 1.3, -15]} s={[36, 0.3, 0.2]} c="#f8f9fa" />
    {/* a little pet that hops */}
    <group position={[11, Math.abs(Math.sin(f / 8)) * 0.8, -4]}>
      <B p={[0, 0.7, 0]} s={[1.4, 1.2, 1.6]} c="#ffb4a2" />
      <B p={[-0.45, 1.5, 0.3]} s={[0.3, 0.6, 0.3]} c="#ffb4a2" />
      <B p={[0.45, 1.5, 0.3]} s={[0.3, 0.6, 0.3]} c="#ffb4a2" />
      <B p={[-0.3, 0.9, 0.81]} s={[0.15, 0.15, 0.02]} c="#111" />
      <B p={[0.3, 0.9, 0.81]} s={[0.15, 0.15, 0.02]} c="#111" />
    </group>
    {[[-30, 30, -80], [25, 26, -70], [0, 34, -100]].map((p, i) => <Cloud key={i} p={p as V3} f={f} />)}
  </group>
);

const School: React.FC = () => (
  <group>
    <Floor color="#e9e4d8" tex={tiles('#ece6d6', '#d9d2bf', 40)} />
    <B p={[0, 7, -7]} s={[60, 14, 1]} c="#f1e3c8" />
    <B p={[0, 1, -6.4]} s={[60, 2, 0.3]} c="#3d5a80" />
    {/* lockers */}
    {Array.from({ length: 16 }, (_, i) => (
      <group key={i} position={[-15 + i * 2, 0, -6.2]}>
        <B p={[0, 3.6, 0]} s={[1.9, 5, 0.6]} c={i % 2 ? '#457b9d' : '#4a85a8'} />
        {[0, 1, 2].map((k) => <B key={k} p={[0, 5.3 - k * 0.3, 0.32]} s={[1.2, 0.08, 0.02]} c="#1d3557" shadow={false} />)}
        <B p={[0.6, 3.4, 0.32]} s={[0.12, 0.5, 0.04]} c="#adb5bd" shadow={false} />
      </group>
    ))}
    {/* windows above the lockers */}
    {[-12, -4, 4, 12].map((x) => (
      <group key={x} position={[x, 9.5, -6.4]}>
        <B p={[0, 0, 0]} s={[5.4, 3.4, 0.2]} c="#ffffff" />
        <mesh position={[0, 0, 0.12]}>
          <planeGeometry args={[5, 3]} />
          <meshBasicMaterial color="#9fd8ff" />
        </mesh>
      </group>
    ))}
    {/* ceiling lights */}
    {[-10, 0, 10].map((x) => <B key={x} p={[x, 13.6, -1]} s={[5, 0.3, 1]} c="#ffffff" e="#ffffff" ei={1.2} shadow={false} />)}
    <B p={[0, 14, 0]} s={[60, 0.2, 30]} c="#f8f4ea" shadow={false} />
    <pointLight position={[0, 11, 3]} intensity={120} distance={40} color="#fff6e0" />
  </group>
);

const Escape: React.FC<{ f: number }> = ({ f }) => {
  const flicker = 0.7 + 0.3 * Math.sin(f * 0.9) * Math.sin(f * 0.37);
  return (
    <group>
      <Floor color="#2b2d36" />
      <B p={[0, 7, -8]} s={[40, 14, 1]} c="#2f3240" />
      <B p={[-14, 7, 0]} s={[1, 14, 20]} c="#272a36" />
      <B p={[14, 7, 0]} s={[1, 14, 20]} c="#272a36" />
      {/* stone bricks */}
      {Array.from({ length: 24 }, (_, i) => (
        <B key={i} p={[-12 + (i % 8) * 3.4 + (Math.floor(i / 8) % 2) * 1.7, 2 + Math.floor(i / 8) * 3.6, -7.4]} s={[3, 1.4, 0.3]} c="#3b3f52" shadow={false} />
      ))}
      {/* cell bars */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-11 + i * 1.1, 4, -6.6]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 8, 10]} />
          <meshStandardMaterial color="#8d99ae" metalness={0.3} roughness={0.4} />
        </mesh>
      ))}
      <B p={[-6.6, 8.1, -6.6]} s={[10.4, 0.4, 0.4]} c="#6c757d" />
      {/* glowing exit door */}
      <group position={[7, 0, -7.3]}>
        <B p={[0, 3, 0]} s={[3.4, 6, 0.4]} c="#0f5132" e="#00ff7f" ei={0.35 * flicker} />
        <mesh position={[0, 7, 0.3]}>
          <planeGeometry args={[3, 1.3]} />
          <meshBasicMaterial map={sign('EXIT', '#003d1f', '#39ff88')} />
        </mesh>
        <pointLight position={[0, 3, 2]} intensity={40 * flicker} distance={16} color="#39ff88" />
      </group>
      {/* lasers */}
      {[1.2, 2.6].map((y, i) => (
        <mesh key={i} position={[-4, y + Math.sin(f / 18 + i) * 0.4, -4]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 18, 8]} />
          <meshBasicMaterial color="#ff1744" />
        </mesh>
      ))}
      <pointLight position={[-4, 5, 2]} intensity={25 * flicker} distance={20} color="#ff3355" />
      <pointLight position={[0, 9, 6]} intensity={60} distance={30} color="#8aa2ff" />
    </group>
  );
};

const DeadTree: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <B p={[0, 3, 0]} s={[0.9, 6, 0.9]} c="#3b2f2f" />
    <B p={[1, 4.6, 0]} s={[2.2, 0.4, 0.4]} c="#3b2f2f" r={[0, 0, 0.6]} />
    <B p={[-0.9, 5.4, 0]} s={[2, 0.4, 0.4]} c="#3b2f2f" r={[0, 0, -0.7]} />
    <B p={[0.4, 6.4, 0.3]} s={[1.6, 0.35, 0.35]} c="#3b2f2f" r={[0.3, 0, 0.9]} />
  </group>
);

const Mansion: React.FC<{ f: number }> = ({ f }) => {
  const glow = (n: number) => 0.6 + 0.4 * Math.abs(Math.sin(f / (11 + n * 3) + n));
  return (
    <group>
      <Floor color="#4b5d3a" />
      {/* the old house on the hill */}
      <group position={[0, 0, -26]}>
        <B p={[0, 6, 0]} s={[30, 12, 10]} c="#4a4458" />
        <B p={[-7, 15, 1]} s={[14, 6, 8]} c="#3f3a4d" />
        <B p={[9, 16, 0]} s={[5, 8, 5]} c="#3f3a4d" />
        <mesh position={[9, 22, 0]} castShadow>
          <coneGeometry args={[4, 5, 4]} />
          <meshStandardMaterial color="#231f2e" />
        </mesh>
        <mesh position={[-7, 20, 1]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[10, 5, 4]} />
          <meshStandardMaterial color="#231f2e" />
        </mesh>
        <B p={[0, 12.2, 0]} s={[31, 0.5, 11]} c="#231f2e" />
        {[-11, -5, 5, 11].map((x, n) => (
          <mesh key={x} position={[x, 6.5, 5.05]}>
            <planeGeometry args={[3, 4.4]} />
            <meshStandardMaterial color="#ffcf5c" emissive="#ffb020" emissiveIntensity={glow(n)} />
          </mesh>
        ))}
        {[-10, -4].map((x, n) => (
          <mesh key={x} position={[x, 15, 5.05]}>
            <planeGeometry args={[2.4, 2.4]} />
            <meshStandardMaterial color="#ffcf5c" emissive="#ffb020" emissiveIntensity={glow(n + 4) * 0.8} />
          </mesh>
        ))}
        <B p={[0, 3, 5.2]} s={[4, 6, 0.3]} c="#2b1a12" />
      </group>
      {/* graves and an iron fence */}
      {[[-13, -8], [-9, -11], [12, -9], [16, -12], [-17, -13]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, 0, (i % 2 ? 1 : -1) * 0.08]}>
          <B p={[0, 1.1, 0]} s={[1.6, 2.2, 0.5]} c="#8d99ae" />
          <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.8, 0.8, 0.5, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#8d99ae" />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 21 }, (_, i) => <B key={i} p={[-20 + i * 2, 1.5, -17]} s={[0.25, 3, 0.25]} c="#14121a" />)}
      <B p={[0, 2.8, -17]} s={[42, 0.2, 0.2]} c="#14121a" />
      <DeadTree p={[-22, 0, -22]} s={1.3} />
      <DeadTree p={[21, 0, -20]} s={1.1} />
      <pointLight position={[0, 6, 4]} intensity={50} distance={30} color="#b9a3ff" />
    </group>
  );
};

export const World3D: React.FC<{ id: string; f: number; night?: boolean; lavaRise: number }> = ({ id, f, night, lavaRise }) => {
  const look = worldLook(id, night);
  return (
    <>
      <primitive attach="background" object={sky(look.skyTop, look.skyBottom)} />
      <fog attach="fog" args={[look.fog, 30, look.indoor ? 120 : 160]} />
      <hemisphereLight args={[look.indoor ? '#fff6e5' : '#cfe8ff', '#6b5a45', look.ambient]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        castShadow
        position={[10, 22, 14]}
        intensity={look.sun}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {night && !look.indoor && <Stars />}
      {night && <pointLight position={[0, 7, 6]} intensity={70} distance={30} color="#9db4ff" />}
      {id === 'obby' && <Obby f={f} />}
      {id === 'lava' && <Lava f={f} rise={lavaRise} />}
      {id === 'tycoon' && <Tycoon f={f} />}
      {id === 'pets' && <Pets f={f} />}
      {id === 'school' && <School />}
      {id === 'escape' && <Escape f={f} />}
      {id === 'mansion' && <Mansion f={f} />}
    </>
  );
};
