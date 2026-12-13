# Runbook

How to operate the channel once it is running. Everything here works from a phone with the GitHub mobile app or a browser.

## How it runs

| Workflow | When (Monterrey time) | What it does |
|---|---|---|
| Post | 12:00 and 15:00 daily (catch-up runs 18:30 and 21:00) | Renders the next planned story and publishes it; plans 7 days itself if the queue is empty |
| Weekly batch | Sunday 03:17 | Stats report issue, plans the next 14 stories (long-form video only if `LONGFORM_ENABLED` is `true`) |
| Login check | 1st and 15th of the month | Tests the YouTube and Instagram logins and renews the Instagram token |
| Publish approved | Only when you run it | Publishes a post waiting in the review queue |

Scheduled runs only happen while the repo variable `SCHEDULE_ENABLED` is `true`.

## What the channel posts

Two Roblox-style story shorts a day, rendered in real 3D: original blocky toy figures in block worlds, name tags and chat bubbles over heads, a narrator and character voices, word-by-word captions and music, all made by code. A story video takes about 7 minutes to render on a GitHub runner (software WebGL, no GPU needed). The repo variable `CONTENT` switches it: `stories` (default) or `puzzles` for the old physics puzzles.

## Pause and resume

- **Pause everything:** repo → Settings → Secrets and variables → Actions → Variables → set `SCHEDULE_ENABLED` to `false`.
- **Resume:** set it back to `true`. Then run "Weekly batch" by hand once if the queue is empty.
- **Pause one workflow:** Actions → pick the workflow → "…" → Disable workflow.

## Run something by hand

Actions → pick the workflow → Run workflow.

- **Post, dry run on:** renders a video and uploads nothing. The video is in the run's Artifacts for 7 days.
- **Post, dry run off:** publishes the next due post now. Enter an `id` to post a specific one.
- **Weekly batch, dry run off:** plans the next 7 days immediately.

## Approve or reject a review post

Each waiting post has an issue titled "Review: …".

- **Approve:** Actions → Publish approved → Run workflow → enter the id from the issue (for example `2026-11-16-1`).
- **Reject:** close the issue. The private YouTube upload stays private; delete it in YouTube Studio if you want.
- After 5 approvals on a platform, that platform publishes automatically. The counters are in `data/review.json`; set a number back to 0 to return that platform to review.
- A held Instagram video expires after 7 days. If it expired, run Post with the same id and dry run off to render it again.

## Reading failures

A failed run retries once, then opens an issue titled "Pipeline failure: …" with the failing step and the last lines of output.

| Message contains | Meaning | Fix |
|---|---|---|
| `missing secrets` | A secret is not set | Add it under Settings → Secrets and variables → Actions |
| `oauth2.googleapis.com … 400` or `invalid_grant` | YouTube login expired or revoked | "Refresh tokens" below |
| `graph.instagram.com … 190` or `OAuthException` | Instagram token expired or revoked | "Refresh tokens" below |
| `quotaExceeded` or `uploadLimitExceeded` | YouTube daily limit hit | Wait a day; nothing else to do |
| `nothing due` with 0 items queued | The queue is empty | Run Weekly batch with dry run off |
| `puzzle changed since it was planned` | Story or puzzle code was edited after planning | Set `data/queue.json` to `[]`; the next Post run plans a fresh week |
| `Instagram processing failed` | Meta rejected the video file | Re-run once; if it repeats, open a maintenance session |
| Render or `npm ci` errors | Dependency or runner change | Open a maintenance session |

A failed post is safe to re-run: platforms that already succeeded are skipped.

## Refresh tokens

- **YouTube:** the refresh token lasts as long as the Google app is "In production" and is used at least once every 6 months. If it dies, repeat the YouTube authorization step in `SETUP.md` and replace the `YT_REFRESH_TOKEN` secret.
- **Instagram:** the token lasts 60 days. The login check renews it twice a month and, if the `GH_ADMIN_TOKEN` secret is set, saves the new one by itself. Without that secret it opens an issue asking you to generate a new token in the Meta app dashboard (SETUP.md, block 3) and replace `IG_ACCESS_TOKEN`. A token that has already expired cannot be renewed, only regenerated. The `GH_ADMIN_TOKEN` itself expires on the date you chose; GitHub emails you before it does.
- Never paste a token into an issue, a commit or a chat. Only into GitHub's secret form.

## Adding Instagram later

Do block 3 of `SETUP.md` (token in the `IG_ACCESS_TOKEN` secret), then set the repo variable `PLATFORMS` to `youtube,instagram`. Instagram then starts its own 5-post review period.

## Turning the weekly long-form video on

Set the repo variable `LONGFORM_ENABLED` to `true`. The Sunday job then uploads a 16:9 compilation of the week's best puzzles to YouTube. It is off by default.

## How Instagram uploads work

Instagram downloads the video from a public address. The job attaches the file to a temporary GitHub release, publishes, and deletes the release within minutes. If you ever see a release named "Temporary upload" left behind, delete it.

## Keeping ideas fresh

The planner never repeats an idea (`family:variant`) within 12 days, which needs at least 24 ideas. The weekly report states the current count and warns when the pool is too small. New variants need a Claude Code session: ask it to "add two new variants to <family> following the freefall reference, with simulation tests".

## Maintenance sessions

- Model: Sonnet 5.5 for routine fixes and new variants. Opus 5.5 only for a bug that survives two attempts.
- Start by saying "read CLAUDE.md"; it holds the file map and decisions so nothing is re-researched.
- Research in `research/` is reusable for 30 days from the date in each file.

## Public repo note

Scheduled workflows in a public repo stop after 60 days without repository activity. The pipeline commits data every day, which should count as activity. If runs ever stop without a failure issue, open Actions: GitHub shows a banner with a button to re-enable them.
