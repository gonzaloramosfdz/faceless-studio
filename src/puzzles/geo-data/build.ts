// Regenerates countries.json from the Natural Earth 1:50m admin-0 countries GeoJSON (public domain).
// Usage: npx tsx src/puzzles/geo-data/build.ts [path/to/ne_50m_admin_0_countries.geojson]
// Download: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const input = process.argv[2] ?? join(here, '../../../work/geo/ne50.geojson');
const R = 6371.0088; // km, mean Earth radius
const rad = Math.PI / 180;
type Ring = number[][];
type Poly = Ring[]; // outer ring then holes

// Brand safety. Territories whose status or borders are disputed or partial. They never appear as a question
// subject or an answer, and any country touching them is dropped from the border questions.
const EXCLUDED_CODES = new Set(['TWN', 'XKX', 'KOS', 'ESH', 'SAH', 'PSE', 'SOL', 'CYN', 'SOL', 'CNM', 'SAH', 'CYP',
  // Members whose borders or territory are contested (Crimea, Transnistria, Kosovo, Western Sahara, Caucasus, Kashmir, Palestine...).
  'RUS', 'UKR', 'MDA', 'SRB', 'MAR', 'GEO', 'ARM', 'AZE', 'ISR', 'IND', 'PAK', 'CHN']);
// Countries with a land or sea border dispute that makes any size, length or neighbour claim contestable.
const DISPUTED = new Set([
  'IND', 'PAK', 'CHN', 'ISR', 'MAR', 'AZE', 'ARM', 'GEO', 'RUS', 'UKR', 'CYP', 'SRB', 'EGY', 'SDN', 'SSD', 'SYR', 'LBN', 'JOR', 'SAU', 'YEM',
  'SOM', 'ETH', 'ERI', 'DJI', 'MRT', 'DZA', 'TUR', 'ARG', 'GBR', 'GUY', 'SUR', 'VEN', 'BLZ', 'GTM', 'JPN', 'KOR', 'PRK', 'NPL', 'BTN', 'BGD',
  'MMR', 'ESP', 'COM', 'MUS', 'MDG', 'KEN', 'NAM', 'BWA', 'ZMB', 'GNQ', 'GAB', 'MDA', 'IRQ', 'IRN', 'ARE', 'OMN', 'KWT', 'QAT', 'BHR', 'MKD', 'GRC',
  'ALB', 'MNE', 'BIH', 'HRV', 'SVN', 'LAO', 'KHM', 'VNM', 'MYS', 'BRN', 'PHL', 'TLS', 'IDN', 'SGP', 'TJK', 'KGZ', 'UZB', 'TKM', 'AFG', 'LBY', 'TCD',
  'BOL', 'CHL', 'PER', 'ECU', 'COL', 'PAN', 'CRI', 'NIC', 'HND', 'SLV', 'HTI', 'DOM', 'MLT', 'FRA', 'USA', 'NLD', 'DNK', 'NOR', 'PRT', 'NZL', 'AUS', 'SDS',
]);

// Plain spoken names for narration.
const NAMES: Record<string, string> = { CIV: "Cote d'Ivoire", BHS: 'Bahamas', GMB: 'Gambia', COD: 'DR Congo', COG: 'Republic of the Congo', CZE: 'Czechia', FSM: 'Micronesia', STP: 'Sao Tome and Principe', SWZ: 'Eswatini', TLS: 'Timor-Leste', USA: 'United States', GBR: 'United Kingdom', ARE: 'United Arab Emirates' };

const toKm2 = (ring: Ring) => {
  // Chamberlain-Duquette spherical polygon area.
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [l1, p1] = ring[i];
    const [l2, p2] = ring[i + 1];
    s += (l2 - l1) * rad * (2 + Math.sin(p1 * rad) + Math.sin(p2 * rad));
  }
  return Math.abs((s * R * R) / 2);
};
const polyArea = (poly: Poly) => poly.reduce((a, r, i) => a + (i === 0 ? toKm2(r) : -toKm2(r)), 0);

const gc = (a: number[], b: number[]) => {
  const [l1, p1] = a.map((v) => v * rad), [l2, p2] = b.map((v) => v * rad);
  return R * Math.acos(Math.min(1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(l1 - l2)));
};
const centroid = (r: Ring) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];

/** Douglas-Peucker in degrees. */
function simplify(pts: Ring, tol: number): Ring {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  const out = pts.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : pts;
}

const gj = JSON.parse(readFileSync(input, 'utf8'));
type F = { props: any; polys: Poly[]; code: string };
const feats: F[] = gj.features.map((f: any) => ({
  props: f.properties,
  code: f.properties.ADM0_A3 as string,
  polys: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Poly[],
}));

// Shared-vertex neighbour detection over ALL features (so excluded territories are seen too).
const q = (v: number[], d: number) => `${Math.round(v[0] * d)},${Math.round(v[1] * d)}`;
const shared = (d: number) => {
  const at = new Map<string, Set<number>>();
  feats.forEach((f, i) => f.polys.forEach((p) => p.forEach((r) => r.forEach((v) => { const k = q(v, d); (at.get(k) ?? at.set(k, new Set()).get(k)!).add(i); }))));
  const pairs = new Map<string, number>();
  for (const s of at.values()) {
    const a = [...s];
    for (let x = 0; x < a.length; x++) for (let y = x + 1; y < a.length; y++) { const k = `${Math.min(a[x], a[y])}|${Math.max(a[x], a[y])}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
  }
  return pairs;
};
const exact = shared(1e5), loose = shared(1e2);

const isMember = (f: F) => {
  const p = f.props;
  const un = String(p.UN_A3);
  return (p.TYPE === 'Sovereign country' || p.TYPE === 'Country') && p.ADMIN === p.SOVEREIGNT && !un.startsWith('-') && !EXCLUDED_CODES.has(f.code) && !EXCLUDED_CODES.has(p.ISO_A3);
};
const member = feats.map(isMember);

const nbAll: Set<number>[] = feats.map(() => new Set());
const murky = new Set<number>();
for (const [k, n] of exact) {
  const [a, b] = k.split('|').map(Number);
  if (n >= 3) { nbAll[a].add(b); nbAll[b].add(a); } else { murky.add(a); murky.add(b); }
}
for (const [k] of loose) {
  const [a, b] = k.split('|').map(Number);
  if (!nbAll[a].has(b)) { murky.add(a); murky.add(b); }
}

const out: any[] = [];
feats.forEach((f, i) => {
  if (!member[i]) return;
  const parts = f.polys.map((p) => ({ poly: p, area: polyArea(p) }));
  const total = parts.reduce((a, p) => a + p.area, 0);
  const main = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const mc = centroid(main.poly[0]);
  const far = Math.max(...parts.map((p) => gc(mc, centroid(p.poly[0]))));
  const nbs = [...nbAll[i]];
  const touchesExcluded = nbs.some((j) => !member[j]);
  const compact = far < 4500;
  const big = total >= 20000;
  const clean = !DISPUTED.has(f.code) && !murky.has(i);
  // Outline: drop parts under 20 km2 (except the biggest), simplify at 0.03 degrees. Lat span and area use the kept parts only.
  const keepParts = parts.filter((p) => p === main || p.area >= 20);
  const lats = keepParts.flatMap((p) => p.poly[0].map((v) => v[1]));
  const kept = keepParts.reduce((a, p) => a + p.area, 0);
  if (total >= 20000 && kept < total * 0.98) throw new Error(`${f.code}: dropped too much area`);
  const outline = keepParts.map((p) => p.poly.map((r) => simplify(r, 0.03).map((v) => [Math.round(v[0] * 100), Math.round(v[1] * 100)])));
  out.push({
    id: f.code,
    name: NAMES[f.code] ?? f.props.NAME_EN ?? f.props.NAME,
    area: Math.round(kept),
    lat: [Math.round(Math.min(...lats) * 100) / 100, Math.round(Math.max(...lats) * 100) / 100],
    // size and length questions: compact, undisputed. Border questions: also no excluded neighbour and no ambiguous contact.
    size: compact && clean && big,
    borders: clean && !touchesExcluded && f.code !== 'BRA' ? nbs.filter((j) => member[j]).map((j) => feats[j].code).sort() : null,
    parts: outline,
  });
});
out.sort((a, b) => a.id.localeCompare(b.id));
const json = {
  source: 'Natural Earth 1:50m Cultural Vectors, Admin 0 - Countries (public domain), https://www.naturalearthdata.com/',
  radiusKm: R,
  scale: 100,
  countries: out,
};
const dest = join(here, 'countries.json');
writeFileSync(dest, JSON.stringify(json));
console.log(`${out.length} countries, size ${out.filter((c) => c.size).length}, borders ${out.filter((c) => c.borders).length}, ${(JSON.stringify(json).length / 1024).toFixed(0)} KB`);
