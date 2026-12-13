// Usage: failsafe.ts gate | failsafe.ts record --status <success|failure|cancelled> [--dry true]
import { ghCli, gate, record, writeOutput } from '../publish/failsafe';

const [cmd, ...rest] = process.argv.slice(2);
const flag = (n: string) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };

async function main() {
  if (cmd === 'gate') {
    let r: { paused: boolean; url?: string } = { paused: false };
    try { r = await gate(ghCli, process.env.GITHUB_REPOSITORY || ''); } catch (e) { console.log(`gate check failed, treating as unpaused: ${(e as Error).message}`); }
    console.log(r.paused ? `paused: ${r.url}` : 'not paused');
    writeOutput(`paused=${r.paused}`);
  } else if (cmd === 'record') {
    const r = await record(ghCli, process.env, { status: flag('status') || 'success', dry: flag('dry') === 'true' });
    console.log(`failsafe: ${r.action}${r.reason ? ` (${r.reason})` : ''}${r.url ? ` ${r.url}` : ''}`);
  } else {
    console.error('usage: failsafe.ts gate | record --status <success|failure|cancelled> [--dry true]');
    process.exit(2);
  }
}
main().catch((e) => { console.log(`failsafe error: ${(e as Error).message}`); }); // never fail the job
