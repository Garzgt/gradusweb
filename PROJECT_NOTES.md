# Project Notes — Gradus

Running notes for continuity across chat sessions. This file is auto-loaded into
every session (see CLAUDE.md), so a brand-new chat sees it without you pasting
anything.

How to use it:
- Add anything directly under the right section, any time, in your own words.
- "Next To Do" is a queue, not an instruction to act — Claude should read it for
  context but only start work on an item when you explicitly say to.
- Move an item to "Done" once it's actually finished, with a one-line note of
  what changed (not a full changelog — the code and git history are the
  changelog).

## Next To Do

- [ ] Bug in Manage: "movable subject" with guide colors — behaving wrong.
      Details not given yet; ask the user for specifics before investigating.
- [ ] Generation speed-up: local timing now consistently 29-33s (was 78-90s),
      3 consecutive local runs confirmed on both timing and correctness
      (0 unsched/0 conflicts/14-of-14 max_sections via live DB query). Local
      side is done. Still need: an actual `vercel --prod` generation run to
      confirm it completes in real production (network latency to Supabase
      differs from local — can't be inferred, must test).
      If a future run comes in high again, next lever (per the plan) is
      `FULL_TERM_NEIGHBOR_RESCUE_MAX_ATTEMPTS`/`MAX_CANDIDATE_SETS` in
      engine.js — deliberately not touched yet since one run maxed out its
      attempt budget to reach 0 unscheduled (no slack there that time).
- [ ] Add the `assertWithinTimeBudget` timeout checkpoint (mirrors the
      existing `assertNotCancelled` pattern) so a future Vercel timeout kills
      the run with a clear "failed" status instead of leaving
      `schedule_generation_logs.status` stuck on "running" forever. Not yet
      implemented.

## Context / Standing Facts

- Deployed on Vercel, project "gradusweb", **Hobby (free) plan** — 60s hard
  ceiling on serverless function duration, cannot be raised without upgrading.

## Done / Resolved

(Move finished items here with a one-line note. Newest on top.)

- Generation speed-up (code only, no Vercel Pro): fixed 4 rescue tiers in
  `lib/scheduling/engine.js` (`runVenueCongestionRescue`,
  `runSingleEntrySwapRescue`, `runQuotaRebalanceRescue`,
  `runRoomPreferenceRescue`) that were passing bare `staticIdx` into
  `resolveWithFallback` instead of a proper running index, plus trimmed the
  `flex_rescue` variant-search block's attempt/variant-count budgets and the
  blocker-focus retry's `focusLimit`. Result: 102s → 72s → 30.7s across three
  rounds of local runs, correctness (0 unsched/0 conflicts/14-of-14 max
  sections) verified via live DB query after every round. Added phase-level
  `timings` instrumentation (surfaced in the "Copy for Claude" report) that
  made each round's bottleneck identifiable instead of guessed at.
