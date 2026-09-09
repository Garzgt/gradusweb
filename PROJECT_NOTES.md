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

- [ ] A deep multi-angle code review of the whole `lib/scheduling/` engine was
      done (2026-08-27), beyond the quota fix in Done below — surfaced ~15
      more findings not yet acted on: a real false-positive `venue_mismatch`
      conflict for any non-BSIT/BSHM `lecture_lab` subject (`conflictChecker.js`'s
      `checkVenueMismatch` hardcodes program-agnostic logic that doesn't match
      `venueMapper.js`'s actual program-dependent placement rule), BSIT's split
      lec/lab hours hardcoded to 2h/3h regardless of the subject's configured
      `lec_units`/`lab_units` (`getSplitLecLabHours` in patternResolver.js), a
      hardcoded venue-name→program restriction map (`VENUE_PROGRAM_RESTRICTIONS`
      in restrictions.js) that ANDs against — and can silently override — the
      real admin-configured `venue_program_restrictions` table, a
      `toStrategySummary()` signature that silently drops a `heuristic_score`
      argument passed at 13 call sites, plus efficiency wins (`resolvePattern`
      not forwarding its own `idx` into a hot helper) and duplicated logic
      across several rescue tiers. Not re-copied in full here — ask Claude to
      re-review `lib/scheduling/` if picking this up, so findings get
      re-verified against current code rather than trusted stale.
- [ ] Staffing note, not a code task: Faith Sitchon is the sole qualified
      teacher for IT 113, MULTI 213, CAP 413, and ITELEC 2 — one subject in
      every BSIT year level — with `max_teaching_days: 5` and zero backup.
      Normal caps haven't hit this, but stress-testing tighter Weekly Class
      Days caps on 2026-08-27 hit her twice (CAP 413 then ITELEC 2 went
      unscheduled) — confirmed via full manual trace of her calendar plus the
      section's, both genuinely out of room, matching the engine's own
      diagnostics. Real fix if more headroom is ever needed: a second
      qualified teacher for at least one of her subjects, not a code change.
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

- Deployed on Vercel, project "gradusweb", **Hobby (free) plan**. The 60s
  duration ceiling assumed earlier in this project turned out to be stale:
  current Vercel docs (checked 2026-08-23) show Hobby now allows up to 300s
  via Fluid Compute (enabled by default on newer projects). Bumped
  `maxDuration` from 60 to 120 in
  `app/api/super-admin/scheduling/generate/route.js` and confirmed on a real
  `vercel --prod` deploy: a stress-tested run (deliberately tightened
  Weekly Class Days caps) took ~66s internally and still completed and
  committed cleanly — proof the higher ceiling is genuinely active for this
  project, not just theoretical. 120s still leaves real headroom above the
  18-51s normal runtime range; raise further toward 300 only if that
  headroom is ever actually needed.

## Done / Resolved

(Move finished items here with a one-line note. Newest on top.)

- Preferred rooms now honored at placement time, not fought for afterwards
  (2026-09-09). Reported as "SOCSCI 313's preferred room is SCI LAB but one of
  its two split sessions is in RM 103". Investigation found NO engine bug in
  the two individual misses — both were genuine capacity walls, each confirmed
  by exhaustively enumerating the blocker's legal alternatives against the live
  DB: (a) the first blocker, MULTI 213/BSIT 2-A, is `split_lec_lab` whose only
  qualified teacher is Faith Sitchon (the staffing gap already noted below),
  who sits at exactly `max_teaching_days` 5 — its lab row's sole in-hours
  in-cap slot is where it already was, which forced the lecture row onto the
  same day, illegal for a split pattern; (b) the second blocker, IPT 313/BSIT
  3-A, had exactly ONE legal in-hours slot once the section's Weekly Class Days
  cap (BSIT Yr3 = 5, section already at 5 days), the split different-days rule
  and the teacher's configured availability were all applied — again precisely
  where it already sat. `runRoomPreferenceRescue` declined correctly both times.
  The real gap was architectural, and is what got fixed: three changes, all
  config-driven off `teacher_subject_assignments.preferred_venue_id`, nothing
  named in code. (1) venueMapper.js `reservedLast()` inside `findFirstFreeVenue`
  — a venue that is anyone's preferred room sorts to the BACK of every candidate
  pool for subjects that don't prefer it (same shape as the existing
  `splitLibraryLast`); the flag rides on the venue object as
  `is_reserved_by_preference`, set in engine.js's `loadContext`, so all 9
  `findAvailableVenue*` call sites stayed untouched. (2) patternResolver.js
  `prioritizeSlotsByPreferredVenue()`, applied inside `prioritizeSlotsBySectionGap`
  (the one function all 11 slot-ordering paths funnel through) with the venue ids
  threaded in via `buildSubjectSlotOptions` — the day/time slot used to be chosen
  blind and the preference only consulted afterwards by
  `findAvailableVenueWithPreference`, so the room was usually already gone; now
  slots where the preferred room is genuinely free are tried first. This is the
  change that did the heavy lifting. (3) `runRoomPreferenceRescue` no longer
  bails when the preferred room has no blocker — tiers that run after it can
  relocate a preferring entry to a slot where its room is free, so it now just
  moves in (verified against the full projected set, not blueprints alone).
  Both (1) and (2) are pure reorderings of already-valid candidates — nothing is
  ever filtered out, so neither can make a session unplaceable. Also added a
  PREFERRED ROOM SATISFACTION section to the diagnostic report (honored/total
  plus, for each miss, which class was holding the room) — previously an unmet
  preference was invisible unless you eyeballed the schedule, which is how this
  was found in the first place. Measured across three live runs, sem1: preferred
  rooms 3/4 -> 3/4 (miss moved) -> **4/4**; SCI LAB occupants 25 -> 21 and
  non-preferring occupants that had an alternative room available 7 -> 4;
  runtime 18.3s -> 16.2s. Final run independently verified against the live DB
  (not the report's own numbers): 374 entries, 0 conflicts across
  teacher/venue/section, 36/36 sections, 0 `max_sections` violations across all
  31 caps, 0 `max_teaching_days` violations across all 55 active teachers.
  Known trade-off, accepted: honoring a room can push a class later in the day —
  BSIT 3-B's second SOCSCI 313 session moved 11:30 -> 16:00, the only slot all
  week where the room, teacher and section were simultaneously free.
  Second semester also regenerated and independently verified clean on this
  code (329 entries, 0 conflicts, 40/40 sections, 0 violations across all 44
  `max_sections` caps and all 55 teachers' `max_teaching_days`). Sem2 has zero
  preferred rooms configured, which doubled as proof the three changes go fully
  dormant when none is set: the PREFERRED ROOM SATISFACTION section correctly
  does not render at all, and both reorderings early-return.

- Stress test of the scheduling engine (2026-09-09), run against live data on
  both semesters to find where it actually breaks. Method: tighten one Weekly
  Class Days cap at a time, regenerate, then verify against the live DB rather
  than trusting the report — entries, conflicts across teacher/venue/section,
  section coverage, every `max_sections` cap, every teacher's
  `max_teaching_days`, every section's weekly day cap, and blocked-days
  compliance. Results:
  * Sem1 BSIT Yr4 4 -> 3 days: PASSED, but strained — runtime 20.3s -> 53.0s,
    strategy auto-switched from flex_rescue to bottleneck_rescue, 11 attempts,
    and the full-term neighbor rescue had to rearrange 6 unrelated sections to
    make room. All three Yr4 sections landed on 3 days with non-overlapping
    day combinations.
  * Sem1 BSHM Yr3 6 -> 5 days: FAILED with 1 unscheduled — and the failure
    surfaced in BSHM **Yr1**, not Yr3 (ripple). PPC 113 / BSHM 1-B had exactly
    one usable day (Tue) but is a split pattern needing two. Wednesday was one
    room short: section free, teacher free, all 14 lecture rooms full.
  * Fixed by an INPUT change, not code: removed Friday from BSHM 1-B's
    `blocked_days`. That alone restored 0 unscheduled — and notably the section
    still used only 4 days, it just needed Friday to be an *option*, so the
    Weekly Class Days cap did not have to be raised. Once BSHM Yr3 went back to
    6, the section stopped using Friday entirely, confirming the unblock was a
    safety valve rather than a permanent need; the block was restored.
  * Sem1 with a preferred room configured while still tightened: preferred
    rooms held at **4/4** under maximum pressure, but 1 unscheduled appeared
    (CAP 413 / BSIT 4-A, single_day needing a 3h block, teacher Faith Sitchon).
    Verified genuinely impossible: 0 legal 3h blocks anywhere once her 5/5
    `max_teaching_days` and the section's 3/3 day cap were both applied. Honest
    caveat recorded at the time: the engine also picked a different strategy on
    that run, so the reservation cannot be proven to be the sole cause — but
    under 100% room utilisation, protecting a room for one teacher plausibly
    costs another class its slot.
  * Sem2 BSIT Yr3 6 -> 5 days: PASSED clean, runtime 33.1s -> 52.0s. The three
    sections each dropped a different day (not just Saturday), but Friday load
    rose to 7.5h / 9.5h / 8.0h — legal inside the 10.5h window, rough on
    students. The `max_teaching_days` rescue caught two over-cap teachers this
    time (Jeffrey Gomez, Mylene Canta) versus one in sem1.
  In every failure the root cause was STAFFING, never the algorithm. Supporting
  numbers from a full input audit: **92 scheduled subjects have only one
  qualified teacher**, and 18 of 55 active teachers are already at their
  `max_teaching_days` cap; at normal caps every one of the 16 program/year
  groups sits exactly at its weekly day cap, i.e. zero slack anywhere in the
  system. Faith Sitchon alone was the binding constraint in three separate
  failures (MULTI 213, CAP 413, and the earlier ITELEC 2 case) — she is the sole
  qualified teacher for IT 113, MULTI 213, CAP 413 and ITELEC 2 with no backup.
  Also worth knowing: sem2's Year 4 sections are pure OJT with NO venue at all,
  so 12 of the 40 sections never compete for rooms (they do still consume
  teacher days). Data trap hit three times while verifying and worth
  remembering: section codes AND subject codes repeat across
  semesters/programs (two `PPC 113` rows, two `BSHM 1-B` rows), so any ad-hoc
  query must filter by semester/term or it silently reads the wrong row.
  Baseline after restoring every cap: sem1 374 entries / 15.0s, all checks
  clean.

- Quota-violation safety-net bug fixed (2026-08-27), found via deliberate
  stress-testing (tightened Weekly Class Days caps on BSIT Yr4 and BSHM Yr3
  to probe edge cases) and confirmed via live-DB checks beyond the report's
  own conflict count — same independent-verification standard as every entry
  below. Two-part fix in `lib/scheduling/engine.js`: (1) `runQuotaRebalanceRescue`
  — the only tier that actively fixes over-cap `max_sections` violations —
  was gated, both at its call site and inside its own early-return, on
  `selectedAttempt.unscheduled_count === 0`. Any run ending with even one
  unrelated unscheduled item (e.g. a genuinely infeasible subject elsewhere)
  silently skipped quota cleanup entirely. Confirmed live: a stress run
  committed 4 real over-cap teacher/subject assignments to the DB with zero
  visibility, since `detectAllConflicts` doesn't check `max_sections` at all
  — it didn't even register as a conflict. Fixed by dropping the
  `unscheduled_count` condition from both the call site and the function's
  own guard; verified nothing downstream of this tier in the pipeline
  depends on `unscheduled_count` staying untouched, so this costs nothing on
  the placement side. (2) Five other eviction-based rescue tiers
  (`runSingleEntrySwapRescue`, `runRoomPreferenceRescue`,
  `tryEvictLabBlockersAndPlace`/`runMaxTeachingDaysRescue`,
  `runVenueCongestionRescue`, `runSplitLecLabVenueRescue`) re-placed an
  evicted blocker using the full unfiltered teacher list, unlike
  `runQuotaRebalanceRescue` which already excludes at-cap teachers
  (`excludeTeachersAtCapForSubject`) — generalized that same exclusion to
  all five, so none of them can introduce a fresh quota violation while
  rescuing something else. Verified via (a) a stress run that exercised the
  fix directly (BOPMAN/BSHM 3-A reshuffle, evicted commitments correctly
  re-placed without violating anyone's cap) — 0 quota violations, 0
  room/teacher overlaps, 0 `max_teaching_days` violations, all independently
  re-checked, not just the report's own numbers; (b) a full regression check
  on both semesters back at their normal/original Weekly Class Days caps —
  both clean across the same 4 independent checks (sem1: 374 entries, sem2:
  329 entries). One unrelated case surfaced during stress-testing and
  deliberately left alone — see the staffing note in Next To Do above
  (Faith Sitchon / ITELEC 2): genuine data gap, not an engine bug, no code
  fix applies.
- Two more scheduling-engine bugs found via live-DB verification after the
  Juiguilon/HEWEST work below (2026-08-23), both now fixed and confirmed
  clean on both semesters (including an independent room-overlap
  re-check and a `split_lec_lab` same-day re-check, not just the
  generation report's own conflict count): (1) `runMaxTeachingDaysRescue`'s
  day-relocation loop moved individual lecture/lab rows without knowing
  `split_lec_lab` subjects require their two halves on different days —
  could land both CSS 113 sessions for BSIT 1-B on the same day if that
  happened to free up the teacher's calendar. Fixed by excluding any day a
  same teacher+subject+section row already occupies, for every entry the
  tier tries to move (not just split patterns — two rows of the identical
  subject+section were only ever separate entries because they belong on
  separate days). (2) A real S2-severity room-overlap conflict, traced to
  the tier's Computer Lab eviction helper (`tryEvictLabBlockersAndPlace`):
  it re-placed an evicted blocker (e.g. SAM 413/BSIT 4-B) *before*
  reserving the slot the incoming entry was about to take, so the resolver
  had no way of knowing that slot was spoken for and could — and did —
  place the evicted class right back into the exact slot it just vacated.
  Fixed by reserving the target slot with a placeholder blueprint before
  searching for the evicted blocker's new home. Confirmed
  `runSplitLecLabVenueRescue` (the other eviction-based tier) doesn't share
  this bug — it already resolves the real target placement first, before
  touching evicted blockers, so nothing else needed changing there.
- Teacher account delete/link/email management overhaul (2026-08-23) — DONE,
  live-DB verified via throwaway test accounts (created, exercised, fully
  purged each time, no residue). Root cause of the reported "database error"
  on delete: the old DELETE handler tried to hard-delete `profiles` and then
  `auth.users`, but grades, attendance entries, notifications, classlist
  import logs, and admin audit logs all carry non-cascading FKs onto
  `profiles.user_id`/`auth.users` once an account has any history — Postgres
  correctly refused every time (Supabase surfaces this as "Database error
  deleting user"). Fixed by no longer attempting the impossible hard delete:
  DELETE now unlinks the teacher, deactivates the profile, and bans the auth
  account (~100yr ban) instead — same end result the UI already promised
  (login revoked, teacher record + grade history intact), just reachable.
  Also fixed in the same pass: (1) `TeacherAccountList.jsx` `handleFormError`
  was calling `setShowCreate(false)`, a leftover reference to state that
  doesn't exist in this component — threw an unhandled ReferenceError on any
  link failure, swallowing the real error toast; removed. (2) Added a
  "reactivate" flow: linking a teacher with an email that belongs to a
  previously-deleted (deactivated+banned, unlinked) teacher account now
  offers to reactivate that account instead of a dead-end "already exists"
  error (`PATCH action: "reactivate"` — unbans, reactivates, re-links, sends
  a fresh set-password link). (3) Added a "Change Email" action for linked
  teachers (`PATCH action: "change_email"`, new edit icon in the row
  actions) — caught and fixed a real bug during testing where
  `auth.admin.updateUserById`'s email-conflict error is a generic 500
  "unexpected_failure" (unlike `createUser`'s recognizable 422/"already"),
  which would have leaked a raw internal error instead of a clean "email
  already exists" message; fixed by checking `profiles` for the conflicting
  email up front instead of parsing the auth error after the fact. Only
  `app/api/super-admin/user-role-management/teachers/route.js` and
  `.../teachers/components/TeacherAccountList.jsx` changed. Known trade-off:
  a deleted account's email stays permanently owned by that dead row (can't
  be reused for a *different* new account, only reactivated for the same
  one) — this was already true before the fix, just silently broken instead
  of working.
- Mark Juiguilon `max_teaching_days` conflict (6 days vs cap 5) fixed —
  live-DB verified sem1 clean (375 entries, 0 conflicts including a full
  independent max_teaching_days re-check across every teacher, 0
  max_sections violations, 18.6s runtime). Chased through several rounds:
  (1) discovered via routine post-"clean-report" DB verification, not shown
  by the report itself; (2) traced to opening the Library venue to all 4
  departments (per explicit request, matching real campus schedule) —
  ground truth confirmed BSIT should use Library ~2x/week but our engine
  was using it 11x while BSBA (real ~6x) got 0, so capped BSIT's Library
  lecture-overflow fallback at 2 (`LIBRARY_FALLBACK_MAX_SUBJECTS` in
  venueMapper.js, same shape as the earlier COMLAB fix); (3) that fixed
  Library monopolization but Juiguilon still landed on a 6th day via
  ordinary room congestion — traced to a separate, more systemic bug:
  `baselineConflictCount` (the "did this swap make things worse" gate used
  by every rescue tier) was computed once from `workingEntries` alone,
  which is always `[]` for a full regeneration, so it was permanently stuck
  at 0 regardless of what the primary pass actually produced — any
  pre-existing conflict silently poisoned every tier's gate, rejecting good
  swaps unrelated to it (confirmed via debug trace: a legitimate quota
  swap kept getting rejected with "conflicts 1 > baseline 0"). Fixed by
  refreshing the baseline once `selectedAttempt` is finalized, before any
  rescue tier runs; (4) built a new rescue tier, `runMaxTeachingDaysRescue`
  (runs last in the pipeline), which for an over-cap teacher tries to
  evacuate their lightest-loaded day entirely, relocating every entry on it
  onto one of the teacher's other already-used days only. First version
  only looked for an empty slot and failed every time — traced via a
  granular debug capture (free-slot / eligible / venue-blocked counts per
  candidate day) to genuine Computer Lab scarcity (BSIT has only 2 comlabs
  total, both often already occupied), not a bug. Extended with the same
  proven multi-eviction pattern from `runSplitLecLabVenueRescue` (evict the
  comlab occupant, re-place it elsewhere, keep only if conflicts don't
  increase) — worked on the first try after that. Also fixed, in passing,
  a `runQuotaRebalanceRescue` bug where a teacher over cap by more than one
  section only got fixed by one swap and stopped (found via the same
  Fabon/HEWEST case), and a `runQuotaRebalanceRescue` speed regression
  (46.9s in one run) from its reshuffle-fallback trying every teacher in
  the system uncapped — now tries subject-qualified teachers first, capped
  at 15 total. Sem1 confirmed clean (18.6s). Sem2 needed two more rounds on
  this same quota-rebalance tier before it was fully clean: (5) the
  single-eviction reshuffle couldn't free a big enough block when a
  candidate teacher (Basilio) had two back-to-back classes jointly blocking
  the target slot — extended with a bounded same-day pair-eviction fallback
  (tries evicting 2 commitments together, both re-placement orderings,
  capped at 6 pairs, only runs after the cheaper single-eviction pass
  already failed); (6) that unlocked a candidate fix but it kept getting
  correctly rejected for "violations unchanged" — traced via an added
  before/after violation diff in the debug trace to a real bug: re-placing
  an evicted commitment searched the full teacher list without excluding
  teachers already at their own cap for *that* commitment's subject,
  landing the evicted HECOSTCON class on Abigail Isidro who was already at
  2/2, creating a new violation instead of a fix. Same bug class as an
  earlier fix, just not yet applied to the commitment-reshuffle step —
  extracted a shared `excludeTeachersAtCapForSubject` helper and applied it
  to both the single- and pair-commitment re-placement paths. Both semesters
  now live-DB verified clean: 0 unscheduled, 0 conflicts, 0 max_sections
  violations, 0 max_teaching_days violations, sem1 18.6s / sem2 41.3s —
  both comfortably under the 60s Hobby-plan cap.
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
