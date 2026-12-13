// The selected formats the planner draws from after the experiment. Written by src/analytics (weekly job).
import { readJson, writeJson } from '../core/util';

export interface SelectedFormat {
  idea: string; // `family:variant`
  /** Mean video score of the format (z-score scale, can be negative). */
  score: number;
  /** Planner weight, always > 0, higher for a better score. */
  weight: number;
  /** Scored videos behind the score; 0 for a format on trial. */
  videos: number;
  /** 'selected' from the experiment ranking, or 'trial' (added by a 4-weekly swap). */
  status: 'selected' | 'trial';
  since: string; // date it entered the list
}
export interface FormatsFile {
  selectedAt: string;
  formats: SelectedFormat[];
}

export const FORMATS_SIZE = 15;
export const FORMATS_POSTS_PER_DAY = 2;

/** Format -> weight, or undefined when no selection has been made yet. */
export function loadFormats(): Record<string, number> | undefined {
  const f = readJson<FormatsFile | null>('formats.json', null);
  if (!f?.formats?.length) return undefined;
  return Object.fromEntries(f.formats.map((x) => [x.idea, Math.max(0.05, x.weight)]));
}

/** The whole selection file (selectedAt and formats), or undefined before the first selection. */
export function loadFormatsFile(): FormatsFile | undefined {
  const f = readJson<FormatsFile | null>('formats.json', null);
  return f?.formats?.length ? f : undefined;
}
export function saveFormatsFile(f: FormatsFile) {
  writeJson('formats.json', f);
}
