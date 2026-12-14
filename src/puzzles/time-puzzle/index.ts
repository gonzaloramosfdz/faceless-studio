import { rng } from '../../core/rng';
import type { Family, Line, Puzzle } from '../../core/types';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface TimeStep {
  text: string;
  value: string;
}
export interface TimeParams {
  variant: 'weekday' | 'clock-angle' | 'friday-13';
  /** weekday: date. friday-13: y only. */
  y: number;
  m: number;
  d: number;
  /** clock-angle: the time shown (hour 1 to 12, minute 0 to 59). */
  hour: number;
  minute: number;
  /** Answer data. weekday: index 0=Sunday. clock-angle: degrees. friday-13: how many. */
  weekdayIndex: number;
  angle: number;
  count: number;
  /** friday-13: weekday index of the 13th of each month. */
  thirteenths: number[];
  steps: TimeStep[];
  fact: string;
}

/** Zeller's congruence for the Gregorian calendar. Returns 0=Saturday, 1=Sunday, ... 6=Friday. */
export function zeller(y: number, m: number, d: number): number {
  const mm = m < 3 ? m + 12 : m;
  const yy = m < 3 ? y - 1 : y;
  const K = yy % 100, J = Math.floor(yy / 100);
  return (d + Math.floor((13 * (mm + 1)) / 5) + K + Math.floor(K / 4) + Math.floor(J / 4) + 5 * J) % 7;
}
/** 0=Sunday ... 6=Saturday. */
export const weekdayOf = (y: number, m: number, d: number) => (zeller(y, m, d) + 6) % 7;

const blank = (): Omit<TimeParams, 'variant' | 'steps' | 'fact'> => ({ y: 0, m: 0, d: 0, hour: 0, minute: 0, weekdayIndex: 0, angle: 0, count: 0, thirteenths: [] });

// Dates people may associate with sad events are skipped.
const AVOID = new Set(['9-11', '12-7', '4-15', '1-28', '4-20', '3-11', '8-6', '8-9', '4-26', '7-7', '12-26', '10-29', '5-12', '2-1']);

const trimNum = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

function weekday(seed: number, r: ReturnType<typeof rng>): Puzzle<TimeParams> {
  let y: number, m: number, d: number;
  do { y = r.int(1900, 2099); m = r.int(1, 12); d = r.int(1, 28); } while (AVOID.has(`${m}-${d}`));
  const mm = m < 3 ? m + 12 : m;
  const yy = m < 3 ? y - 1 : y;
  const K = yy % 100, J = Math.floor(yy / 100);
  const mt = Math.floor((13 * (mm + 1)) / 5);
  const t1 = d + mt, t2 = K + Math.floor(K / 4), t3 = Math.floor(J / 4) + 5 * J;
  const sum = t1 + t2 + t3;
  const idx = weekdayOf(y, m, d);
  const wrong = r.shuffle([0, 1, 2, 3, 4, 5, 6].filter((i) => i !== idx)).slice(0, 2);
  const opts = r.shuffle([idx, ...wrong]);
  return {
    family: 'time-puzzle',
    seed,
    key: `time-puzzle:weekday:${y}-${m}-${d}`,
    label: 'Which weekday?',
    question: `Which day of the week is ${MONTHS[m - 1]} ${d}, ${y}? No calendar allowed.`,
    options: opts.map((i) => WEEKDAYS[i]),
    answerIndex: opts.indexOf(idx),
    answer: WEEKDAYS[idx],
    thinkSeconds: 8,
    stepCount: 3,
    params: {
      ...blank(),
      variant: 'weekday',
      y, m, d,
      weekdayIndex: idx,
      steps: [
        { text: 'Day + month part', value: `${d} + ${mt} = ${t1}` },
        { text: 'Year part', value: `${K} + ${Math.floor(K / 4)} = ${t2}` },
        { text: 'Century part', value: `${Math.floor(J / 4)} + ${5 * J} = ${t3}` },
        { text: 'Total, remainder after 7', value: `${sum} → ${sum % 7}` },
      ],
      fact: `Zeller: remainder ${sum % 7} means ${WEEKDAYS[idx]}`,
    },
  };
}

function clockAngle(seed: number, r: ReturnType<typeof rng>): Puzzle<TimeParams> {
  let h: number, mi: number, angle: number;
  do {
    h = r.int(1, 12);
    mi = r.next() < 0.7 ? 5 * r.int(0, 11) : r.int(0, 59);
    const hourDeg = 30 * (h % 12) + 0.5 * mi;
    const minDeg = 6 * mi;
    const gap = Math.abs(hourDeg - minDeg);
    angle = Math.min(gap, 360 - gap);
  } while (angle === 0 || angle === 180);
  const hourDeg = 30 * (h % 12) + 0.5 * mi, minDeg = 6 * mi;
  const raw = Math.abs(hourDeg - minDeg);
  const lazy = Math.abs(30 * (h % 12) - minDeg);
  const lazyAngle = Math.min(lazy, 360 - lazy);
  const cands = [lazyAngle, 360 - angle, angle + 15, angle - 15, angle + 30, angle - 30, angle + 5, angle - 5, angle + 10, raw === angle ? 0 : raw];
  const pool = [...new Set(cands)].filter((v) => v > 0 && v < 360 && v !== angle);
  const picked = r.shuffle(pool).slice(0, 2);
  const opts = r.shuffle([angle, ...picked]);
  const fmt = (v: number) => `${trimNum(v)}°`;
  const time = `${h}:${String(mi).padStart(2, '0')}`;
  const gapText = raw > 180 ? `360 − ${trimNum(raw)} = ${trimNum(angle)}°` : `${trimNum(angle)}°`;
  return {
    family: 'time-puzzle',
    seed,
    key: `time-puzzle:clock-angle:${h}:${mi}`,
    label: 'Clock hands',
    question: `What is the smaller angle between the hour hand and the minute hand at ${time}?`,
    options: opts.map(fmt),
    answerIndex: opts.indexOf(angle),
    answer: fmt(angle),
    thinkSeconds: 9,
    stepCount: 3,
    params: {
      ...blank(),
      variant: 'clock-angle',
      hour: h,
      minute: mi,
      angle,
      steps: [
        { text: 'Hour hand', value: `30 × ${h % 12} + 0.5 × ${mi} = ${trimNum(hourDeg)}°` },
        { text: 'Minute hand', value: `6 × ${mi} = ${minDeg}°` },
        { text: 'Gap, the short way round', value: gapText.includes('−') ? gapText : `|${trimNum(hourDeg)} − ${minDeg}| = ${trimNum(angle)}°` },
      ],
      fact: `The hour hand creeps 0.5° every minute`,
    },
  };
}

function friday13(seed: number, r: ReturnType<typeof rng>): Puzzle<TimeParams> {
  const y = r.int(1900, 2099);
  const th = Array.from({ length: 12 }, (_, i) => weekdayOf(y, i + 1, 13));
  const count = th.filter((w) => w === 5).length;
  const months = th.map((w, i) => (w === 5 ? MONTHS[i] : '')).filter(Boolean);
  return {
    family: 'time-puzzle',
    seed,
    key: `time-puzzle:friday-13:${y}`,
    label: 'Unlucky days?',
    question: `How many times does Friday the 13th happen in the year ${y}?`,
    options: ['1', '2', '3'],
    answerIndex: count - 1,
    answer: String(count),
    thinkSeconds: 8,
    stepCount: 3,
    params: {
      ...blank(),
      variant: 'friday-13',
      y,
      count,
      thirteenths: th,
      steps: [{ text: 'Check the 13th of every month', value: `${count} Friday${count === 1 ? '' : 's'}` }],
      fact: months.join(' and ').replace(/, ([^,]*)$/, ' and $1'),
    },
  };
}

function generate(seed: number): Puzzle<TimeParams> {
  const r = rng(seed);
  return r.pick([weekday, clockAngle, friday13])(seed, r);
}

const end = 'Follow for a new puzzle every day.';

function narrate(p: Puzzle<TimeParams>): Line[] {
  const { variant, y, m, d, hour, minute, steps, angle, count, thirteenths } = p.params;
  const run: Line = { id: 's0', kind: 'step', step: 0, text: 'Lock in your answer. Now watch it work out.' };
  const make = (h1: string, h2: string, s1: string, s2: string, f1: string): Line[] => [
    { id: 'h1', kind: 'hook', text: h1 },
    { id: 'h2', kind: 'hook', text: h2 },
    run,
    { id: 's1', kind: 'step', step: 1, text: s1 },
    { id: 's2', kind: 'step', step: 2, text: s2 },
    { id: 'f1', kind: 'final', text: `${f1} ${end}` },
  ];
  if (variant === 'weekday') {
    const total = Number(steps[3].value.split(' ')[0]);
    return make(
      `Which day of the week was ${MONTHS[m - 1]} ${d}, ${y}?`,
      'You cannot look at a calendar.',
      `It falls on a ${p.answer}.`,
      `Zeller's method adds three parts, the day and month, the year, and the century. The total is ${total}. Divide by seven and the remainder is ${total % 7}, which means ${p.answer}.`,
      'A little arithmetic can name any day in history.',
    );
  }
  if (variant === 'clock-angle') {
    const hd = 30 * (hour % 12) + 0.5 * minute;
    const nm = (x: number) => (Number.isInteger(x) ? String(x) : `${Math.floor(x)} and a half`);
    return make(
      `It is exactly ${hour}:${String(minute).padStart(2, '0')} on an analog clock.`,
      'What is the angle between the two hands?',
      `It is ${nm(angle)} degrees.`,
      `The minute hand sits at ${6 * minute} degrees. The hour hand has already moved on, to ${nm(hd)} degrees, because it creeps half a degree every minute. The gap is ${nm(angle)} degrees.`,
      'Do not forget the hour hand moves too.',
    );
  }
  const fridays = thirteenths.map((w, i) => (w === 5 ? MONTHS[i] : '')).filter(Boolean);
  const names = fridays.length > 1 ? `${fridays.slice(0, -1).join(', ')} and ${fridays[fridays.length - 1]}` : fridays[0];
  return make(
    `Friday the thirteenth. How many times does it happen in ${y}?`,
    'Pick one, two, or three.',
    `It happens ${count === 1 ? 'once' : count === 2 ? 'twice' : 'three times'}, in ${names}.`,
    'Check what weekday the thirteenth falls on in each of the twelve months. Every year has at least one Friday the thirteenth, and no year has more than three.',
    'The calendar repeats in a pattern, so the unlucky day always comes back.',
  );
}

export const timePuzzle: Family<TimeParams> = { id: 'time-puzzle', generate, narrate };
