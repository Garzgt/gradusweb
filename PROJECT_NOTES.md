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
- [ ] Add the `assertWithinTimeBudget` timeout checkpoint (mirrors the
      existing `assertNotCancelled` pattern) so a future Vercel timeout kills
      the run with a clear "failed" status instead of leaving
      `schedule_generation_logs.status` stuck on "running" forever. Not
      urgent now that generation runs well under the 60s cap (see Done below),
      but still worth adding as a safety net against future regressions.
      If timing ever creeps up again, next lever (per the original plan) is
      `FULL_TERM_NEIGHBOR_RESCUE_MAX_ATTEMPTS`/`MAX_CANDIDATE_SETS` in
      engine.js — deliberately not touched during the speed-up work since one
      run maxed out its attempt budget to reach 0 unscheduled (no slack there
      that time).

## Context / Standing Facts

- Deployed on Vercel, project "gradusweb", **Hobby (free) plan** — 60s hard
  ceiling on serverless function duration, cannot be raised without upgrading.

## Done / Resolved

(Move finished items here with a one-line note. Newest on top.)

- First-semester unscheduled item fixed — BSIT 3-B `ITELEC 2` (split_lec_lab,
  teacher Sitchon) now schedules cleanly (0 unscheduled, both semesters,
  live-DB verified: 0 max_sections violations across all 75 configured caps,
  0 conflicts, and the two classes `runSplitLecLabVenueRescue` displaces to
  make room — HPBUSTECH/BSHM 4-B and SAM 413/BSIT 4-B — both confirmed
  re-placed elsewhere, not dropped). Two distinct root causes chased before
  landing on the real one: (1) suspected comlab congestion again (same shape
  as the BSIT 3-A case above — sole teacher, two unrelated classes on the
  one workable slot), confirmed via ground truth and a debug trace that the
  multi-eviction path found the right slot but every attempt failed with
  zero explanation; (2) turned out the debug trace was empty because
  `checkTeacherEligibility` was rejecting Sitchon before ever reaching the
  venue logic — she was at exactly 24/24 `max_load_units`. Initially assumed
  this was a real hard cap needing a data fix (raise her limit), but tracing
  `PATTERN_RESOLVER_OPTIONS` proved `ignoreMaxLoad: true` is already the
  system-wide default nearly everywhere — max load has never been a hard
  block for normal placements. The actual bug: `runVenueCongestionRescue`
  and `runSplitLecLabVenueRescue` were both calling `checkTeacherEligibility`
  with a bare `{}` instead of `patternResolverOptions`, silently re-enabling
  the hard cap only inside those two tiers. Fixed by passing
  `{ ...patternResolverOptions, sectionId: section.id }` instead — a
  one-line change per call site, no new logic, no speed cost. Once fixed,
  the already-correct multi-eviction/permutation machinery from the BSIT 3-A
  fix worked immediately, no further changes needed. Confirmed both
  semesters clean, run duration still well under the 60s cap (~24-36s).
- Second-semester unscheduled item fixed — BSIT 3-A `ITELEC 4` (split_lec_lab)
  now schedules cleanly (0 unscheduled, both semesters, live-DB verified:
  0 max_sections violations across all 75 configured caps, 0 conflicts).
  Root cause was NOT what it first looked like: Herrera had free time, but
  both Computer Labs were simultaneously occupied by unrelated classes at
  his only workable slot. Chased a rescue-tier fix first (`runVenueCongestionRescue`
  deliberately excludes split_lec_lab; built a companion `runSplitLecLabVenueRescue`
  through 3 iterations — wrong venue-matching rule, single-eviction-only,
  then a working multi-eviction+permutation version) before finding the
  real lever: compared real campus schedule vs generated and found the
  actual cause was the engine using the BSIT lecture-into-comlab overflow
  fallback 4x more than reality (4 lecture sessions crowding comlabs vs the
  real schedule's 1), eating into lab-room capacity all week. Fixed by
  lowering `COMLAB_LECTURE_FALLBACK_MAX_SUBJECTS` 3→1 in
  `lib/scheduling/venueMapper.js` — a single, low-risk constant on an
  already-last-resort fallback, not new eviction logic. The rescue-tier
  code (`runSplitLecLabVenueRescue`) is left in place, enabled, correct,
  and harmless — it simply has nothing to do now that the root congestion
  is gone; kept as a real capability for any future split_lec_lab+venue-
  congestion case. Confirmed both semesters clean after the fix.
- Generation speed-up (code only, no Vercel Pro) — DONE and confirmed in
  production. Fixed 4 rescue tiers in `lib/scheduling/engine.js`
  (`runVenueCongestionRescue`, `runSingleEntrySwapRescue`,
  `runQuotaRebalanceRescue`, `runRoomPreferenceRescue`) that were passing bare
  `staticIdx` into `resolveWithFallback` instead of a proper running index,
  plus trimmed the `flex_rescue` variant-search block's attempt/variant-count
  budgets and the blocker-focus retry's `focusLimit`. Result: 102s → 72s →
  ~30s locally (3 consecutive runs), then **38.7s on an actual `vercel --prod`
  run** — comfortably under the 60s Hobby-plan cap with ~21s margin.
  Correctness (0 unsched/0 conflicts/0 max_sections violations across all 31
  configured caps) verified via live DB query after every round, including
  the production run. Added phase-level `timings` instrumentation (surfaced
  in the "Copy for Claude" report) that made each round's bottleneck
  identifiable instead of guessed at. No Vercel Pro upgrade needed.
