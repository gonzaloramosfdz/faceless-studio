// Writes experiments/plan.json: the 50 experiment posts and every variable of each.
// Usage: tsx src/cli/experiment.ts [--force]   (refuses to overwrite a plan that has already started posting)
import { flag, localDate } from '../core/util';
import { buildExperiment, loadPlan, savePlan } from '../script/experiment';
import { loadHistory, loadQueue } from '../script/queue';

const past = [...loadHistory(), ...loadQueue()];
const old = loadPlan();
if (old && past.some((p) => p.experiment !== undefined) && !flag('force')) {
  console.log('experiments/plan.json is already in use by queued or posted items; pass --force to rebuild it');
  process.exit(1);
}
const plan = buildExperiment({
  seedBase: 20261213,
  usedSeeds: new Set(past.map((p) => p.seed)),
  usedKeys: new Set(past.map((p) => p.key)),
  created: localDate(),
});
savePlan(plan);
const formats = new Set(plan.posts.map((p) => p.idea));
console.log(`wrote ${plan.posts.length} posts, ${formats.size} distinct formats, per niche ${JSON.stringify(plan.niches)}`);
for (const p of plan.posts) console.log(`  ${String(p.n).padStart(2)}  ${p.niche.padEnd(10)} ${p.idea.padEnd(30)} ${p.hook.padEnd(9)} ${p.length}`);
