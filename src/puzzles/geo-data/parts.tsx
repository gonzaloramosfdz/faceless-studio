// Small drawing helpers shared by the geo boards.
import React from 'react';
import { theme } from '../../visuals/theme';
import { extent, project, ringsToPath, type Country, type Proj } from './index';

export const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

export interface Placed {
  rings: number[][][];
  cx: number;
  cy: number;
}
/** Projects a country and returns the rings plus the centre of their extent (for placing in a panel). */
export function place(c: Country, proj: Proj): Placed {
  const rings = project(c, proj);
  const e = extent(rings);
  return { rings, cx: (e.x0 + e.x1) / 2, cy: (e.y0 + e.y1) / 2 };
}
export const extentSize = (rings: number[][][]) => {
  const e = extent(rings);
  return { w: e.x1 - e.x0, h: e.y1 - e.y0 };
};

export const Shape: React.FC<{ d: string; fill: string; opacity?: number; stroke?: string; sw?: number }> = ({ d, fill, opacity = 1, stroke = theme.bg, sw = 2 }) => (
  <path d={d} fill={fill} fillOpacity={opacity} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" fillRule="evenodd" />
);

export const Label: React.FC<{ x: number; y: number; text: string; color: string; size: number; anchor?: 'start' | 'middle' | 'end'; opacity?: number }> = ({ x, y, text, color, size, anchor = 'middle', opacity = 1 }) => (
  <text x={x} y={y} fill={color} opacity={opacity} fontFamily={theme.font} fontWeight={800} fontSize={size} textAnchor={anchor}>
    {text}
  </text>
);
export { ringsToPath };
