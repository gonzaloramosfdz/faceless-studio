// Independent implementations used only by the tests: they read the vendored outlines but share no code with index.ts.
import raw from './countries.json';

type RawC = { id: string; name: string; area: number; lat: number[]; size: boolean; borders: string[] | null; parts: number[][][][] };
export const all = raw.countries as RawC[];
export const find = (id: string) => all.find((c) => c.id === id)!;

/** Cylindrical equal-area shoelace: x = lon (radians), y = sin(lat). Area = R^2 * shoelace. Different formula from the Chamberlain-Duquette one in index.ts. */
export function areaCylindrical(c: RawC): number {
  const R = 6371.0088;
  let total = 0;
  for (const poly of c.parts)
    poly.forEach((ring, k) => {
      let s = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = [(ring[i][0] / 100) * (Math.PI / 180), Math.sin((ring[i][1] / 100) * (Math.PI / 180))];
        const [x2, y2] = [(ring[i + 1][0] / 100) * (Math.PI / 180), Math.sin((ring[i + 1][1] / 100) * (Math.PI / 180))];
        s += x1 * y2 - x2 * y1;
      }
      total += (k === 0 ? 1 : -1) * Math.abs(s / 2) * R * R;
    });
  return total;
}

/** Flat-map (Mercator) apparent area, using the integral of sec^2(lat) numerically on a 0.02 degree grid of the cylindrical area. Independent of the shoelace in index.ts. */
export function areaMercatorByStrips(c: RawC): number {
  const R = 6371.0088;
  // Cut each ring into latitude strips: strip area on the sphere times sec^2(strip middle).
  let total = 0;
  const step = 0.25; // degrees
  for (const poly of c.parts) {
    for (let k = 0; k < poly.length; k++) {
      const ring = poly[k];
      const sign = k === 0 ? 1 : -1;
      let lo = 1e9, hi = -1e9;
      for (const p of ring) { lo = Math.min(lo, p[1] / 100); hi = Math.max(hi, p[1] / 100); }
      for (let a = Math.floor(lo / step) * step; a < hi; a += step) {
        const mid = a + step / 2;
        // Width of the polygon at this latitude: sum of crossing intervals (even-odd).
        const xs: number[] = [];
        for (let i = 0; i < ring.length - 1; i++) {
          const [x1, y1, x2, y2] = [ring[i][0] / 100, ring[i][1] / 100, ring[i + 1][0] / 100, ring[i + 1][1] / 100];
          if ((y1 <= mid && y2 > mid) || (y2 <= mid && y1 > mid)) xs.push(x1 + ((mid - y1) / (y2 - y1)) * (x2 - x1));
        }
        xs.sort((p, q) => p - q);
        let w = 0;
        for (let i = 0; i + 1 < xs.length; i += 2) w += xs[i + 1] - xs[i];
        const sphere = w * (Math.PI / 180) * R * R * (Math.sin((a + step) * (Math.PI / 180)) - Math.sin(a * (Math.PI / 180)));
        total += sign * sphere / Math.cos(mid * (Math.PI / 180)) ** 2;
      }
    }
  }
  return total;
}

export function latRange(c: RawC): [number, number] {
  let lo = 1e9, hi = -1e9;
  for (const poly of c.parts) for (const p of poly[0]) { lo = Math.min(lo, p[1] / 100); hi = Math.max(hi, p[1] / 100); }
  return [lo, hi];
}

/** Minimum vertex-to-vertex distance (degrees) between two countries' outer rings. Bounding boxes prune far pairs. */
const box = (c: RawC) => {
  let w = 1e9, e = -1e9, s = 1e9, n = -1e9;
  for (const poly of c.parts) for (const p of poly[0]) { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); }
  return { w, e, s, n };
};
export function minGap(a: RawC, b: RawC): number {
  const [ba, bb] = [box(a), box(b)];
  const m = 50; // 0.5 degree margin, in stored units
  if (ba.e + m < bb.w || bb.e + m < ba.w || ba.n + m < bb.s || bb.n + m < ba.s) return 1e9;
  const rings = (c: RawC) => c.parts.flatMap((poly) => poly);
  const segDist = (p: number[], u: number[], v: number[]) => {
    const [dx, dy] = [v[0] - u[0], v[1] - u[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - (u[0] + t * dx), p[1] - (u[1] + t * dy)) / 100;
  };
  let best = 1e9;
  const one = (x: RawC, y: RawC) => {
    for (const r of rings(x)) for (const p of r) for (const q of rings(y)) for (let i = 0; i < q.length - 1; i++) best = Math.min(best, segDist(p, q[i], q[i + 1]));
  };
  one(a, b);
  one(b, a);
  return best;
}

export const KM_DEG = (2 * Math.PI * 6371.0088) / 360;

/** Texts of a puzzle that a viewer reads or hears. */
export function textsOf(p: { question: string; options?: string[]; answer: string; params: any }, lines: { text: string }[]): string[] {
  return [p.question, ...(p.options ?? []), p.answer, p.params.fact, ...lines.map((l) => l.text)];
}

/** Removes every phrase a validator recognises (and checks it); any digit left over is an unchecked number and fails. */
export function checkNumbers(texts: string[], validators: { re: RegExp; ok: (m: RegExpMatchArray) => boolean; what: string }[]): void {
  for (const t of texts) {
    let rest = t;
    for (const v of validators) {
      rest = rest.replace(new RegExp(v.re.source, 'g'), (...args) => {
        const m = args.slice(0, -2) as unknown as RegExpMatchArray;
        if (!v.ok(m)) throw new Error(`unverified ${v.what}: "${m[0]}" in "${t}"`);
        return ' ';
      });
    }
    if (/\d/.test(rest)) throw new Error(`unchecked number in "${t}" (left: "${rest}")`);
  }
}

/** Names that may appear: only countries in the data. Returns every country name found in a text. */
export const namesIn = (t: string) => all.filter((c) => t.includes(c.name)).map((c) => c.name);

export const close = (x: number, y: number, rel: number) => Math.abs(x - y) <= rel * Math.abs(y);
