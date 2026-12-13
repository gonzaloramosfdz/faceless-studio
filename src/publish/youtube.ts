// YouTube Data API v3 through plain HTTPS. Secrets come from the environment and are never logged.
import { readFileSync, statSync } from 'node:fs';
import { http, need } from '../core/util';

let cached: { token: string; until: number; scope: string } | undefined;

export const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
];

export async function accessToken(): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.token;
  need('YT_CLIENT_ID', 'YT_CLIENT_SECRET', 'YT_REFRESH_TOKEN');
  const res = await http('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      // Trimmed: a stray space or line break from pasting would otherwise break the login.
      client_id: process.env.YT_CLIENT_ID!.trim(),
      client_secret: process.env.YT_CLIENT_SECRET!.trim(),
      refresh_token: process.env.YT_REFRESH_TOKEN!.trim(),
      grant_type: 'refresh_token',
    }),
  });
  const data: any = await res.json();
  cached = { token: data.access_token, until: Date.now() + (data.expires_in - 60) * 1000, scope: data.scope ?? '' };
  return cached.token;
}

export interface YtUpload {
  file: string;
  title: string;
  description: string;
  tags: string[];
  privacy: 'private' | 'public';
  categoryId?: string;
}

export async function upload(u: YtUpload): Promise<{ id: string; url: string }> {
  const token = await accessToken();
  const size = statSync(u.file).size;
  const start = await http('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(size),
    },
    body: JSON.stringify({
      snippet: { title: u.title, description: u.description, tags: u.tags, categoryId: u.categoryId ?? '27', defaultLanguage: 'en' },
      status: { privacyStatus: u.privacy, selfDeclaredMadeForKids: false, containsSyntheticMedia: true, embeddable: true },
    }),
  });
  const location = start.headers.get('location');
  if (!location) throw new Error('YouTube did not return an upload URL');
  const done = await http(location, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'video/mp4', 'Content-Length': String(size) },
    body: readFileSync(u.file),
  });
  const video: any = await done.json();
  return { id: video.id, url: `https://youtu.be/${video.id}` };
}

/** Review approval: flips a private upload to public. */
export async function makePublic(id: string) {
  const token = await accessToken();
  await http('https://www.googleapis.com/youtube/v3/videos?part=status', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, status: { privacyStatus: 'public', selfDeclaredMadeForKids: false, containsSyntheticMedia: true } }),
  });
}

export async function stats(ids: string[]): Promise<Record<string, { views: number; likes: number; comments: number }>> {
  const out: Record<string, { views: number; likes: number; comments: number }> = {};
  if (!ids.length) return out;
  const token = await accessToken();
  for (let i = 0; i < ids.length; i += 50) {
    const res = await http(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.slice(i, i + 50).join(',')}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data: any = await res.json();
    for (const v of data.items ?? [])
      out[v.id] = { views: Number(v.statistics.viewCount ?? 0), likes: Number(v.statistics.likeCount ?? 0), comments: Number(v.statistics.commentCount ?? 0) };
  }
  return out;
}

/** Fails loudly if the refresh token has expired or been revoked. Used by the monthly token check. */
/** Shape checks that reveal nothing secret: lengths, expected prefixes and stray whitespace. */
export function describeSecrets(): string {
  const id = process.env.YT_CLIENT_ID ?? '';
  const sec = process.env.YT_CLIENT_SECRET ?? '';
  const tok = process.env.YT_REFRESH_TOKEN ?? '';
  const ws = (v: string) => (v !== v.trim() || /\s/.test(v) ? 'HAS WHITESPACE' : 'clean');
  return [
    `client id: ${id.length} chars, ${ws(id)}, ends with .apps.googleusercontent.com: ${id.trim().endsWith('.apps.googleusercontent.com')}, project number ${id.trim().split('-')[0].replace(/\d(?=\d{4})/g, '*')}, starts ${id.trim().split('-')[1]?.slice(0, 4) ?? '?'}`,
    `client secret: ${sec.length} chars, ${ws(sec)}, starts with GOCSPX-: ${sec.trim().startsWith('GOCSPX-')}`,
    `refresh token: ${tok.length} chars, ${ws(tok)}, starts with 1//: ${tok.trim().startsWith('1//')}`,
  ].join('\n');
}

// Login check: the refresh token works, carries every scope the pipeline needs, and both APIs answer.
export async function check(): Promise<string> {
  cached = undefined;
  const token = await accessToken();
  const granted = cached!.scope.split(' ');
  const missing = SCOPES.filter((s) => !granted.includes(s));
  if (missing.length) throw new Error(`refresh token lacks scopes: ${missing.join(', ')}`);
  const auth = { headers: { Authorization: `Bearer ${token}` } };
  const ch: any = await (await http('https://www.googleapis.com/youtube/v3/channels?part=id&mine=true', auth)).json();
  if (!ch.items?.length) throw new Error('token works but sees no YouTube channel');
  const end = new Date().toISOString().slice(0, 10);
  const start = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10);
  const rep: any = await (await http(`https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start}&endDate=${end}&metrics=views`, auth)).json();
  return `channel found, scopes ok, Analytics API answered (28-day views: ${rep.rows?.[0]?.[0] ?? 0})`;
}

export interface VideoAnalytics {
  averageViewPercentage: number;
  averageViewDuration: number;
  subscribersGained: number;
}

/** YouTube Analytics API v2 for one batch of video ids (keep batches at 50). Throws on HTTP failure; the caller records it. */
export async function analyticsBatch(ids: string[], startDate: string, endDate: string): Promise<Record<string, VideoAnalytics>> {
  if (!ids.length) return {};
  const token = await accessToken();
  const q = new URLSearchParams({
    ids: 'channel==MINE',
    startDate,
    endDate,
    dimensions: 'video',
    metrics: 'averageViewPercentage,averageViewDuration,subscribersGained',
    filters: `video==${ids.join(',')}`,
  });
  const res = await http(`https://youtubeanalytics.googleapis.com/v2/reports?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  return parseAnalyticsRows(await res.json());
}

/** Reads the Analytics response by column name, so a changed column order cannot shift the numbers. */
export function parseAnalyticsRows(data: any): Record<string, VideoAnalytics> {
  const cols: string[] = (data?.columnHeaders ?? []).map((c: any) => String(c?.name ?? ''));
  const at = (name: string) => cols.indexOf(name);
  const out: Record<string, VideoAnalytics> = {};
  for (const row of data?.rows ?? []) {
    const id = row[at('video')];
    if (typeof id !== 'string') continue;
    out[id] = {
      averageViewPercentage: Number(row[at('averageViewPercentage')] ?? 0),
      averageViewDuration: Number(row[at('averageViewDuration')] ?? 0),
      subscribersGained: Number(row[at('subscribersGained')] ?? 0),
    };
  }
  return out;
}
