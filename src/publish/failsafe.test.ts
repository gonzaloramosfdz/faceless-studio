import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gate, record, redact, type Gh } from './failsafe';

const env = { GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '100', GITHUB_WORKFLOW: 'Post', GITHUB_WORKFLOW_REF: 'o/r/.github/workflows/post.yml@refs/heads/main' };

function fake(opts: { prev?: string; paused?: boolean }) {
  const calls: { method: string; path: string; body?: any }[] = [];
  const gh: Gh = async (method, path, body) => {
    calls.push({ method, path, body });
    if (path.includes('/actions/workflows/post.yml/runs')) return { workflow_runs: [{ id: 100, conclusion: 'failure' }, { id: 90, conclusion: opts.prev ?? 'success' }] };
    if (path.includes('/jobs')) return { jobs: [{ name: 'post', steps: [{ name: 'Render and post', conclusion: 'failure' }, { name: 'ok', conclusion: 'success' }] }] };
    if (path.includes('issues?state=open')) return opts.paused ? [{ number: 7, html_url: 'https://x/7' }] : [];
    if (method === 'POST' && path.endsWith('/issues')) return { html_url: 'https://x/8' };
    return {};
  };
  return { gh, calls };
}
const posts = (c: { method: string; path: string; body?: any }[], end: string) => c.filter((x) => x.method === 'POST' && x.path.endsWith(end));

test('two failures in a row open exactly one issue', async () => {
  const f = fake({ prev: 'failure' });
  const r = await record(f.gh, env, { status: 'failure' });
  assert.equal(r.action, 'opened');
  const issues = posts(f.calls, '/issues');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].body.title, 'Paused: Post failed twice in a row');
  assert.deepEqual(issues[0].body.labels, ['paused', 'failure']);
  assert.match(issues[0].body.body, /actions\/runs\/100/);
  assert.match(issues[0].body.body, /actions\/runs\/90/);
  assert.match(issues[0].body.body, /Render and post/);
  assert.match(issues[0].body.body, /close this issue/);
});

test('failure after success opens nothing', async () => {
  const f = fake({ prev: 'success' });
  assert.equal((await record(f.gh, env, { status: 'failure' })).action, 'none');
  assert.equal(posts(f.calls, '/issues').length, 0);
});

test('existing open paused issue gets a comment, not a new issue', async () => {
  const f = fake({ prev: 'failure', paused: true });
  assert.equal((await record(f.gh, env, { status: 'failure' })).action, 'commented');
  assert.equal(posts(f.calls, '/issues').length, 0);
  assert.equal(posts(f.calls, '/issues/7/comments').length, 1);
});

test('gate reports paused and unpaused', async () => {
  assert.deepEqual(await gate(fake({ paused: true }).gh, 'o/r'), { paused: true, url: 'https://x/7' });
  assert.deepEqual(await gate(fake({}).gh, 'o/r'), { paused: false });
});

test('dry runs and non-failures are ignored', async () => {
  const f = fake({ prev: 'failure' });
  assert.equal((await record(f.gh, env, { status: 'failure', dry: true })).action, 'none');
  assert.equal((await record(f.gh, env, { status: 'success' })).action, 'none');
  assert.equal(f.calls.length, 0);
});

test('redacts long tokens', () => {
  assert.equal(redact(`a ${'x'.repeat(40)} b`), 'a [redacted] b');
});
