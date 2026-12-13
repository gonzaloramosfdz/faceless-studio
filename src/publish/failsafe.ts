// Fail-safe: two failed runs of one workflow in a row open one "paused" issue; the gate step then stops posting.
// REST only. All GitHub calls go through the injectable `Gh` so the logic is testable.
import { execFile } from 'node:child_process';
import { appendFileSync } from 'node:fs';

export type Gh = (method: 'GET' | 'POST', path: string, body?: Record<string, unknown>) => Promise<any>;

export const redact = (s: string) => s.replace(/[A-Za-z0-9_\-]{40,}/g, '[redacted]');

/** Real client: `gh api` with GH_TOKEN from the environment. */
export const ghCli: Gh = (method, path, body) =>
  new Promise((resolve, reject) => {
    // Arrays (labels) need typed fields, so send the whole body as JSON on stdin.
    const useStdin = Boolean(body);
    const a = useStdin ? ['api', '-X', method, path, '--input', '-'] : ['api', '-X', method, path];
    const p = execFile('gh', a, { maxBuffer: 10_000_000 }, (err, out) => {
      if (err) return reject(new Error(`gh api ${method} ${path} failed`));
      try { resolve(out ? JSON.parse(out) : {}); } catch { resolve({}); }
    });
    if (useStdin) p.stdin?.end(JSON.stringify(body));
  });

/** Open issue labelled `paused`, if any (pull requests also come back from this endpoint; skip them). */
export async function findPaused(gh: Gh, repo: string): Promise<{ number: number; url: string } | undefined> {
  const list = await gh('GET', `repos/${repo}/issues?state=open&labels=paused&per_page=10`);
  const hit = (Array.isArray(list) ? list : []).find((i: any) => !i.pull_request);
  return hit ? { number: hit.number, url: hit.html_url } : undefined;
}

export async function gate(gh: Gh, repo: string): Promise<{ paused: boolean; url?: string }> {
  const hit = await findPaused(gh, repo);
  return hit ? { paused: true, url: hit.url } : { paused: false };
}

export const workflowFile = (env: Record<string, string | undefined>) => {
  const ref = env.GITHUB_WORKFLOW_REF || ''; // owner/repo/.github/workflows/post.yml@refs/heads/main
  const m = ref.match(/\.github\/workflows\/([^@/]+)@/);
  return m ? m[1] : env.GITHUB_WORKFLOW_FILE || '';
};

async function failingSteps(gh: Gh, repo: string, runId: number | string): Promise<string[]> {
  try {
    const res = await gh('GET', `repos/${repo}/actions/runs/${runId}/jobs?per_page=30`);
    const names: string[] = [];
    for (const j of res.jobs || []) for (const s of j.steps || []) if (s.conclusion === 'failure') names.push(`${j.name}: ${s.name}`);
    return names;
  } catch {
    return [];
  }
}

export interface RecordResult { action: 'none' | 'opened' | 'commented'; reason?: string; url?: string }

export async function record(
  gh: Gh,
  env: Record<string, string | undefined>,
  opts: { status: string; dry?: boolean },
): Promise<RecordResult> {
  if (opts.dry) return { action: 'none', reason: 'dry run' };
  if (opts.status !== 'failure') return { action: 'none', reason: `status ${opts.status}` };
  const repo = env.GITHUB_REPOSITORY || '';
  const runId = Number(env.GITHUB_RUN_ID);
  const file = workflowFile(env);
  if (!repo || !runId || !file) return { action: 'none', reason: 'missing GITHUB_REPOSITORY, GITHUB_RUN_ID or workflow file' };

  const res = await gh('GET', `repos/${repo}/actions/workflows/${file}/runs?status=completed&per_page=5`);
  const runs: any[] = (res.workflow_runs || []).filter((r: any) => r.id !== runId && r.id < runId);
  runs.sort((a, b) => b.id - a.id);
  // Skipped (schedule off) and cancelled runs say nothing about health; look past them.
  const prev = runs.find((r) => r.conclusion !== 'skipped' && r.conclusion !== 'cancelled');
  if (!prev || prev.conclusion !== 'failure') return { action: 'none', reason: 'previous run did not fail' };

  const base = `https://github.com/${repo}/actions/runs`;
  const wf = env.GITHUB_WORKFLOW || file;
  const [cur, old] = await Promise.all([failingSteps(gh, repo, runId), failingSteps(gh, repo, prev.id)]);
  const list = (a: string[]) => (a.length ? a.map((s) => `- ${s}`).join('\n') : '- unknown');
  const body = redact(
    [
      `Workflow **${wf}** failed twice in a row. Posting is paused.`,
      '',
      `- Latest run: ${base}/${runId}`,
      `- Previous run: ${base}/${prev.id}`,
      '',
      'Failing steps, latest run:',
      list(cur),
      '',
      'Failing steps, previous run:',
      list(old),
      '',
      'To resume: close this issue. The next scheduled run posts again.',
    ].join('\n'),
  );

  const existing = await findPaused(gh, repo);
  if (existing) {
    await gh('POST', `repos/${repo}/issues/${existing.number}/comments`, { body: redact(`Another failure of **${wf}**: ${base}/${runId}\n\nFailing steps:\n${list(cur)}`) });
    return { action: 'commented', url: existing.url };
  }
  const issue = await gh('POST', `repos/${repo}/issues`, { title: `Paused: ${wf} failed twice in a row`, body, labels: ['paused', 'failure'] });
  return { action: 'opened', url: issue?.html_url };
}

export function writeOutput(line: string, file = process.env.GITHUB_OUTPUT) {
  if (file) appendFileSync(file, line + '\n');
}
