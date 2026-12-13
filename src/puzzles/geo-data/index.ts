// Shared geography data and maths for the geo-* puzzle families.
// countries.json is derived from Natural Earth (public domain) by build.ts. Only sovereign UN member states without
// disputed borders are used for subjects; see build.ts.
import data from './countries.json';

export interface Country {
  id: string;
  name: string;
  /** Spherical area in km2 of the kept land parts (computed from the 1:50m outlines). */
  area: number;
  /** [southernmost, northernmost] latitude in degrees. */
  lat: [number, number];
  /** Usable for size and length questions. */
  size: boolean;
  /** Land neighbours (ids), or null when this country is not used for border questions. */
  borders: string[] | null;
  /** Polygons: [outer ring, ...holes], points as [lon, lat] times `scale`. */
  parts: number[][][][];
}

export const RADIUS_KM = data.radiusKm;
export const SCALE = data.scale;
export const SOURCE = data.source;
export const countries = data.countries as Country[];
export const byId: Record<string, Country> = Object.fromEntries(countries.map((c) => [c.id, c]));
export const KM_PER_DEGREE = (Math.PI / 180) * RADIUS_KM;

const rad = Math.PI / 180;
/** Degrees of a stored point. */
export const lonlat = (p: number[]): [number, number] => [p[0] / SCALE, p[1] / SCALE];

/** Spherical polygon ring area in km2 (Chamberlain-Duquette). */
export function ringAreaKm2(ring: number[][]): number {
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [l1, p1] = lonlat(ring[i]);
    const [l2, p2] = lonlat(ring[i + 1]);
    s += (l2 - l1) * rad * (2 + Math.sin(p1 * rad) + Math.sin(p2 * rad));
  }
  return Math.abs((s * RADIUS_KM * RADIUS_KM) / 2);
}
export const outlineAreaKm2 = (c: Country) => c.parts.reduce((a, poly) => a + poly.reduce((b, r, i) => b + (i === 0 ? 1 : -1) * ringAreaKm2(r), 0), 0);

/** Area of the outline after Web-Mercator style projection (what a flat world map shows), in km2 at the equator's scale. */
export function mercatorAreaKm2(c: Country): number {
  const m = (p: number[]) => {
    const [lo, la] = lonlat(p);
    return [lo * rad, Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, la)) * rad) / 2))];
  };
  let total = 0;
  for (const poly of c.parts)
    poly.forEach((ring, i) => {
      let s = 0;
      const pts = ring.map(m);
      for (let k = 0; k < pts.length - 1; k++) s += pts[k][0] * pts[k + 1][1] - pts[k + 1][0] * pts[k][1];
      total += (i === 0 ? 1 : -1) * Math.abs(s / 2);
    });
  return total * RADIUS_KM * RADIUS_KM;
}

export const latSpanDeg = (c: Country) => c.lat[1] - c.lat[0];
export const latSpanKm = (c: Country) => latSpanDeg(c) * KM_PER_DEGREE;
export const midLat = (c: Country) => (c.lat[0] + c.lat[1]) / 2;

export const neighbours = (c: Country) => (c.borders ?? []).map((id) => byId[id]);

// ---- formatting (every number shown or spoken goes through these) ----
export const fmtArea = (km2: number) =>
  km2 >= 1e6 ? `${(Math.round(km2 / 1e5) / 10).toFixed(1)} million square kilometers` : `${Math.round(km2 / 1000)} thousand square kilometers`;
export const fmtAreaShort = (km2: number) => (km2 >= 1e6 ? `${(Math.round(km2 / 1e5) / 10).toFixed(1)}M km²` : `${Math.round(km2 / 1000)}k km²`);
export const fmtDeg = (d: number) => `${Math.round(d)}`;
export const fmtLat = (d: number) => `${Math.round(Math.abs(d))} degrees ${d >= 0 ? 'north' : 'south'}`;
export const fmtLatShort = (d: number) => `${Math.round(Math.abs(d))}°${d >= 0 ? 'N' : 'S'}`;
export const fmtKm = (km: number) => `${(Math.round(km / 100) * 100).toLocaleString('en-US')}`;
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// ---- projections (used by the boards) ----
export type Proj = (lon: number, lat: number) => [number, number];
export const mercator: Proj = (lo, la) => [lo * rad, -Math.log(Math.tan(Math.PI / 4 + (Math.max(-82, Math.min(82, la)) * rad) / 2))];
/** Lambert azimuthal equal-area, in km, centred on (lon0, lat0). y points up on screen (already flipped). */
export const laea = (lon0: number, lat0: number): Proj => (lo, la) => {
  const l = (lo - lon0) * rad, p = la * rad, p0 = lat0 * rad;
  const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)));
  return [RADIUS_KM * k * Math.cos(p) * Math.sin(l), -RADIUS_KM * k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l))];
};
/** Plate carree scaled by cos(lat0): vertical distances are true. Units: km. */
export const plate = (lon0: number, lat0: number): Proj => (lo, la) => [(lo - lon0) * KM_PER_DEGREE * Math.cos(lat0 * rad), -la * KM_PER_DEGREE];

export const bounds = (c: Country) => {
  let w = 1e9, e = -1e9;
  for (const poly of c.parts) for (const p of poly[0]) { w = Math.min(w, p[0] / SCALE); e = Math.max(e, p[0] / SCALE); }
  return { w, e, s: c.lat[0], n: c.lat[1] };
};
export const centre = (c: Country) => { const b = bounds(c); return { lon: (b.w + b.e) / 2, lat: (b.s + b.n) / 2 }; };

/** Projected rings of a country (flat list of rings, holes included). */
export const project = (c: Country, proj: Proj): number[][][] => c.parts.flatMap((poly) => poly.map((r) => r.map((p) => proj(p[0] / SCALE, p[1] / SCALE))));
export const extent = (rings: number[][][]) => {
  let x0 = 1e18, x1 = -1e18, y0 = 1e18, y1 = -1e18;
  for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, x1, y0, y1 };
};
export const ringsToPath = (rings: number[][][], f: (x: number, y: number) => [number, number]) =>
  rings.map((r) => 'M' + r.map(([x, y]) => f(x, y).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z').join('');
