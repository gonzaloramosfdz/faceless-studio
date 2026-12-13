// Canvas-drawn textures for the 3D story look. Everything is drawn by our own code: no game assets.
import * as THREE from 'three';
import type { Face } from '../../stories/arcs';

const cache = new Map<string, THREE.Texture>();

function canvasTexture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  draw(c);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  cache.set(key, tex);
  return tex;
}

/** Studded plastic plate: one stud per tile, the classic toy-brick floor. */
export function studs(color: string, repeat: number): THREE.Texture {
  return canvasTexture(`studs-${color}-${repeat}`, 128, 128, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(0,0,0,0.16)';
    c.lineWidth = 3;
    c.strokeRect(1.5, 1.5, 125, 125);
    const g = c.createRadialGradient(56, 56, 6, 64, 64, 34);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(64, 64, 34, 0, Math.PI * 2);
    c.fill();
  }, [repeat, repeat]);
}

/** Floor tiles for indoor worlds. */
export function tiles(a: string, b: string, repeat: number): THREE.Texture {
  return canvasTexture(`tiles-${a}-${b}-${repeat}`, 128, 128, (c) => {
    c.fillStyle = a;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = b;
    c.fillRect(0, 0, 64, 64);
    c.fillRect(64, 64, 64, 64);
    c.strokeStyle = 'rgba(0,0,0,0.12)';
    c.lineWidth = 2;
    c.strokeRect(0, 0, 64, 64);
    c.strokeRect(64, 64, 64, 64);
  }, [repeat, repeat]);
}

/** Vertical sky gradient used as the scene background. */
export function sky(top: string, bottom: string): THREE.Texture {
  return canvasTexture(`sky-${top}-${bottom}`, 4, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 256);
  });
}

/** Molten lava with bright cracks. Scrolled by the caller for movement. */
export function lava(): THREE.Texture {
  return canvasTexture('lava', 256, 256, (c) => {
    c.fillStyle = '#ff4800';
    c.fillRect(0, 0, 256, 256);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 8 + rnd() * 26;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rnd() < 0.5 ? '#ffd23f' : '#ff9f1c');
      g.addColorStop(1, 'rgba(255,72,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.strokeStyle = 'rgba(120,20,0,0.5)';
    c.lineWidth = 4;
    for (let i = 0; i < 14; i++) {
      c.beginPath();
      let x = rnd() * 256;
      let y = rnd() * 256;
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 60;
        y += (rnd() - 0.5) * 60;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  }, [6, 6]);
}

/** Conveyor belt stripes. */
export function belt(): THREE.Texture {
  return canvasTexture('belt', 64, 64, (c) => {
    c.fillStyle = '#2b2d42';
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#4a4e69';
    c.fillRect(0, 0, 64, 14);
  }, [1, 12]);
}

/** Painted face: two dot eyes and a mouth on a transparent square, drawn onto the front of the head. */
export function face(kind: Face, blink: boolean): THREE.Texture {
  return canvasTexture(`face-${kind}-${blink}`, 256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#1b1b1b';
    c.strokeStyle = '#1b1b1b';
    c.lineCap = 'round';
    const eye = (x: number, y: number) => {
      if (blink) {
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(x - 14, y);
        c.lineTo(x + 14, y);
        c.stroke();
        return;
      }
      c.beginPath();
      c.ellipse(x, y, 13, kind === 'shock' ? 21 : 18, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x - 4, y - 7, 4.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1b1b1b';
    };
    eye(92, 104);
    eye(164, 104);
    c.lineWidth = 10;
    if (kind === 'angry') {
      c.beginPath();
      c.moveTo(66, 70);
      c.lineTo(112, 86);
      c.moveTo(190, 70);
      c.lineTo(144, 86);
      c.stroke();
    }
    if (kind === 'sad') {
      c.beginPath();
      c.moveTo(70, 82);
      c.lineTo(108, 72);
      c.moveTo(186, 82);
      c.lineTo(148, 72);
      c.stroke();
    }
    c.beginPath();
    switch (kind) {
      case 'happy':
        c.fillStyle = '#1b1b1b';
        c.moveTo(84, 150);
        c.quadraticCurveTo(128, 214, 172, 150);
        c.closePath();
        c.fill();
        c.fillStyle = '#e85d75';
        c.beginPath();
        c.ellipse(128, 180, 20, 9, 0, 0, Math.PI * 2);
        c.fill();
        break;
      case 'sad':
        c.moveTo(94, 184);
        c.quadraticCurveTo(128, 150, 162, 184);
        c.stroke();
        break;
      case 'angry':
        c.moveTo(96, 176);
        c.quadraticCurveTo(128, 158, 160, 176);
        c.stroke();
        break;
      case 'shock':
        c.fillStyle = '#1b1b1b';
        c.ellipse(128, 172, 18, 24, 0, 0, Math.PI * 2);
        c.fill();
        break;
      case 'smug':
        c.moveTo(92, 166);
        c.quadraticCurveTo(140, 186, 170, 150);
        c.stroke();
        break;
      default:
        c.moveTo(94, 160);
        c.quadraticCurveTo(128, 186, 162, 160);
        c.stroke();
    }
  });
}

/** A sign with large text, e.g. "EXIT" or "$100". */
export function sign(text: string, bg: string, fg: string): THREE.Texture {
  return canvasTexture(`sign-${text}-${bg}-${fg}`, 256, 128, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = fg;
    c.font = '800 70px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 128, 68);
  });
}

/** Spotted egg shell. */
export function egg(base: string, spot: string): THREE.Texture {
  return canvasTexture(`egg-${base}-${spot}`, 128, 128, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = spot;
    for (const [x, y, r] of [[20, 30, 12], [70, 20, 9], [100, 60, 14], [40, 80, 10], [90, 105, 11], [10, 110, 8]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  });
}
