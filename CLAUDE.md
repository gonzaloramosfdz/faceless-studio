# faceless-studio

Automated YouTube Shorts channel running a 50-video experiment over 25 niches (2 videos each; the Roblox-style story exactly 1), then posting only the 15 best formats. Every video is "predict, then watch": generated and verified by code. English. YouTube only (Instagram built, off: no working IG token). Budget $0. Public repo. Plan: PLAN.md. Research cache: research/ (reuse if under 30 days old).

## Rules that always apply
- The daily pipeline is plain code. No Claude session, no extensions.
- Code generates and solves every puzzle. The LLM only words narration and metadata; a template is the fallback.
- Stories are built by code from a seed (world, arc, cast, wording choices). No Roblox assets, logos or the Roblox name in titles or on screen; the description says the channel is not affiliated with Roblox.
- Never commit, print or log secrets. Check `.gitignore` before each commit. Rendered media never enters the repo.
- Official platform APIs only. No paid tools.
- Stop and ask before: first push, enabling schedules, publishing outside the review flow, anything needing app review.

## Stack
Node 22 + TypeScript (tsx), Remotion 4 for visuals, Python (kokoro-onnx) for voice, numpy for SFX/music/mix, FFmpeg for mux.

## Commands
- `npm test` runs every family's solver tests plus planner and wording tests.
- `npm run models` downloads the voice model into models/.
- `npm run make -- --family <id> --seed <n> --out output/test [--layout landscape]` renders one video (stories: `--family story-obby`).
- `npx tsx src/cli/batch.ts --days 7 [--if-empty]` plans posts into data/queue.json (stories use template wording; puzzles try the LLM if GITHUB_TOKEN is set).
- `npx tsx src/cli/post.ts --dry-run` renders the next due post without uploading.
- Local Chrome: set `CHROME_PATH` to a chrome-headless-shell binary if Remotion cannot download its own. In a Claude cloud session the browser hosts are blocked; `npm i @sparticuz/chromium` in a scratch folder gives one at /tmp/chromium (set LD_LIBRARY_PATH=/tmp/al2023/lib).
- Local secrets for testing: `.env` (gitignored), run with `node --env-file=.env --import tsx <file>`.

## How a story works
- `src/stories/`: `worlds.ts` (7 places, each its own planner family `story-<world>`), `arcs.ts` (6 story types; each beat is one sentence and one shot: actors, actions, faces, effects), `cast.ts` (names, pronouns, Kokoro voices, looks), `index.ts` (families, token filling, title/description/tags).
- Idea = `story-<world>:<arc>` (42 ideas). Two stories a day, never two in the same world on one day, no idea twice within 12 days.
- `src/visuals/story3d/`: real 3D with three.js through `@remotion/three`. `Avatar.tsx` (blocky toy figure, painted faces, hats, poses), `Worlds3D.tsx` (the 7 block worlds, lights, sky), `StoryVideo3D.tsx` (one camera move per sentence, name tags over heads, chat bubbles for spoken lines, word-by-word narrator captions, effects), `textures.ts` (canvas-drawn studs, faces, lava, signs). Composition id `Story`. Story renders need WebGL: `chromiumOptions.gl = 'swangle'` (software, no GPU), about 7 minutes per 45 s video on 4 cores. Dev stills without voices: `work/` is gitignored, see RUNBOOK.
- `buildStoryTimeline` in `src/core/timeline.ts`: one shot per sentence; SFX follow each shot's effects; `music: 'story'` picks the upbeat bed in `mix.py`.
- To add variety: add an arc to `ARCS` (every beat needs at least one actor) or a world to `WORLDS` plus its drawing in `World.tsx`, then `npm test`.

## How a puzzle works
"Predict, then watch": setup, three choices, thinking timer, the simulation plays, one-sentence reason. Each family is `src/puzzles/<id>/index.ts` (generator + physics + template narration), `Board.tsx` (SVG simulation), `<id>.test.ts` (300 seeds checked against an independent simulation). Reference family: `freefall`.
- `key` is `family:variant:params`; `family:variant` is the idea. The planner never repeats an idea within 12 days (needs 24+ ideas) and never repeats a key.
- Lines: h1, h2 (hook), s0 (step 0, simulation plays), s1 (answer), s2 (why), f1 (final).
- `magic-square` and `motion` are older calculation-style families; `magic-square` is excluded from rotation in `src/script/plan.ts`.

## File map
- `src/core/` types, rng, timeline, render (end-to-end video), util (dates, json, http).
- `src/puzzles/<family>/`, `src/puzzles/registry.ts`, `src/visuals/boards.ts` (register a family in both).
- `src/visuals/` Remotion root, Shell (layout), Captions, quiz (useSimTime, Choices, Fact), Work, theme.
- `src/voice/tts.py` Kokoro voice; `src/edit/mix.py` voice + generated SFX and music.
- `src/script/` queue model, plan (weekly planner), wording (one LLM call, validated, template fallback).
- `src/package/metadata.ts` per-platform text + AI disclosure.
- `src/publish/` youtube, meta (Instagram Reels via Instagram Login on graph.instagram.com; video hosted on a temporary GitHub release), github (issues).
- `src/analytics/report.ts` weekly stats, family weights, report issue.
- `src/cli/` make, batch, post, approve, longform, tokencheck.
- `.github/workflows/` post (2x daily), weekly, publish-approved, token-check; `.github/actions/` setup, finish.
- `data/` queue.json, history.json (dedup record), review.json, weights.json, analytics/.
- Docs: PLAN.md, RUNBOOK.md (operate), SETUP.md (accounts and secrets), TOOLS.md, licenses.md.
- `.claude/agents/` 8 subagents (models set in each file). Max 3 at once.

## Measured (4-CPU machine, same size as the public-repo runner)
- Voice about 2 s per sentence plus about 10 s model load. Render about 60 to 80 s for a 40 to 60 s video. Whole video under 2 minutes.

## Experiment (from 2026-12-13)
- Niche = `nicheOf(family)` in `src/script/experiment.ts`: one family each, except physics (8 families), data (`data-*`), geography (`geo-*`) and story (`story-*`). Format = idea key `family:variant`.
- `CONTENT=experiment` (repo variable, also the code default): `src/cli/batch.ts` queues `experiments/plan.json` at 3 a day (variables per post: niche, format, seed, hook setup/question/dare, length short/standard/long = 0.5x/1x/1.5x thinking time); then, until `data/formats.json` exists, every non-story format at 2 a day; then only the selected formats, weighted by score, 2 a day. `npx tsx src/cli/experiment.ts [--force]` rebuilds the plan (refuses once posting has started).
- Planner rule: a format at most once per 7 days; a seed never reused.
- Weekly (Sunday): `src/analytics/report.ts` fetches Data API + Analytics per video (back-fills the 22 old physics videos), scores videos live 7+ days (z-scores: views 40%, avg view % 30%, engagement 20%, subs per 1k views 10%), writes the top 15 to `data/formats.json` once all 50 are scored, swaps bottom 3 for 3 trials every 28 days (`data/formats-log.json`). `src/analytics/review.ts` opens the one issue "Weekly review <date>" (run from the end of batch.ts in the Weekly workflow).
- Fail-safe: two failed runs of a workflow in a row open one issue labeled `paused` (`src/publish/failsafe.ts`, from the finish action); `post.ts` posts nothing while it is open. Close it to resume. Pause everything: `gh variable set SCHEDULE_ENABLED --body false`.
- The gh token here lacks the `workflow` scope, so `.github/workflows/` cannot be pushed from this machine. Cleaner workflow versions (3 explicit post slots, gate step, review step) are on local branch `workflows-pending`; push after `gh auth refresh -s workflow`.
- Story renders on the runner: 12 min (1024 shadow map, all cores). Puzzle renders: about 1 min.

## Cloud status (2026-11-11)
- Repo: github.com/gonzaloramosfdz/faceless-studio (public). `gh` GraphQL is blocked in Claude sessions: use `gh api` REST calls.
- Post dry run on GitHub Actions passes: about 2 min warm, 2.5 min cold. Caches work.
- GitHub Models returns a plain "OK" body (HTTP 200, text/plain) for every request from this repo, including the catalog. LLM wording therefore falls back to the template. Unresolved; do not spend time on it without new information.
- Tested live on 2026-11-12: login check, weekly batch (14 posts planned), post (private YouTube upload + review issue), publish-approved (first video made public; YouTube review counter is 1 of 5).
- Not yet tested: Instagram path, long-form, a scheduled (cron) run.
- Google OAuth app is still in "Testing": the refresh token expires 7 days after 2026-11-12. Owner must publish the app (needs GitHub Pages on /docs for home page and privacy policy links), then make a new client secret and refresh token.
- The session proxy blocks GitHub secrets, variables and Pages API paths: the owner sets `SCHEDULE_ENABLED`, `PLATFORMS`, `LONGFORM_ENABLED` and Pages by hand.
- Secrets: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN; later IG_ACCESS_TOKEN and optional GH_ADMIN_TOKEN.
