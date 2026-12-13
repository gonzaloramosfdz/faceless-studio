import { ISOS, nameOf, seriesOf, valueOf, type IndKey } from './index';

export const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const END_LINE = 'Source: the World Bank. Follow for a new puzzle every day.';

const cache = new Map<string, string[]>();
/** Countries that have a complete yearly series from `from` to `to` (values above zero). Sorted for determinism. */
export function withSeries(k: IndKey, from: number, to: number): string[] {
  const id = `${k}:${from}:${to}`;
  if (!cache.has(id)) cache.set(id, ISOS.filter((iso) => seriesOf(k, iso, from, to)?.every((v) => v > 0)));
  return cache.get(id)!;
}
export { nameOf, valueOf, seriesOf };
