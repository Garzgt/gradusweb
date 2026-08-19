# Spec: Section Quota + Preferred Room on Teacher-Subject Assignment

Status: **Draft — not yet implemented.** Written for review before any schema/UI/engine work starts.

## 1. Problem

Today, `teacher_subject_assignments` is a flat pool: "these teachers are qualified for this subject this term." When a subject has multiple sections, the engine (`selectBestTeacher` in `lib/scheduling/loadBalancer.js`) freely picks whichever qualified teacher is lightest-loaded for each section, independently. There is no way for an admin to:

1. Say "Teacher A should teach 2 of this subject's 3 sections, Teacher B the other 1" — the split that actually happens today is emergent from load-balancing heuristics, not admin intent.
2. Say "when Teacher A teaches this subject, prefer Room X" — every session is placed via the generic venue-type/subtype search with no per-teacher room preference.

## 2. Design principle (non-negotiable)

Everything here is **soft preference with fallback**, never a hard constraint. Both new fields default to "no preference" (today's behavior, unchanged). When set, the engine tries to honor them first and only deviates if that's the only way to keep the subject schedulable. This was chosen specifically so this feature **cannot increase the unscheduled count** relative to today — worst case, a preference silently doesn't apply for one session; it never causes a subject to fail that would otherwise have succeeded.

## 3. Schema changes

Add two nullable columns to `teacher_subject_assignments`:

```sql
ALTER TABLE public.teacher_subject_assignments
  ADD COLUMN max_sections integer CHECK (max_sections IS NULL OR max_sections > 0),
  ADD COLUMN preferred_venue_id uuid REFERENCES public.venues(id);
```

- `max_sections` — cap (not exact count) on how many sections of this subject this teacher should be assigned to, for this term. `NULL` = uncapped (today's behavior).
- `preferred_venue_id` — the room to try first for this teacher's sessions of this subject. `NULL` = no preference (today's behavior). Must be validated at the application layer (not DB constraint) to match the subject's `required_venue_type`/`required_venue_subtype` when both are set — a lecture subject shouldn't accept a lab room as a "preference," it's just wrong.

No new table needed — both fields live on the existing (teacher, subject, term) row, since a teacher's quota and room preference for a subject don't vary by section in the scope you described. If per-section room preference is ever needed later, that would require a new join table (`teacher_subject_section_preferences` or similar) — deliberately not building that now since it wasn't asked for.

## 4. UI changes (Teacher Assignment screen)

**Located and read.** Screen lives at `app/(super-admin)/super-admin/teachers/subject-assignments/`:
- `page.jsx` — server component, fetches terms/teachers/assignments/subjects/programs/versions.
- `components/AssignmentList.jsx` — two modes: an **overview table** of all teachers (assigned count, load bars, "Manage" button), and a **detail mode** per teacher showing their assigned subjects in a table (`Subject Code | Title | Year/Sem | Department | Units | Actions`), with a "+ Add Subject" button.
- `components/AssignmentForm.jsx` — the "Add Subject" modal: filter by Department → Curriculum → Year Level → Semester, multi-select subjects, bulk-assign them all to the one teacher currently in focus, via `createMultipleAssignmentsAction`.
- `services/assignmentService.js` / `actions/assignmentActions.js` — `createAssignment({teacher_id, subject_id, term_id})` inserts one row; `getAllAssignments()` currently selects only `id, teacher_id, subject_id, term_id, program_id`.

**Important consequence**: the whole flow is teacher-first — there's no existing "pick a subject, see all its teachers" view. Trying to build the "toggle: this subject has multiple teachers, then enter each teacher's quota" flow as originally described would mean inventing a new subject-first assignment flow from scratch — a much bigger change than necessary.

**Simpler fit**: since every row in the focused-teacher's assigned-subjects table already *is* one `teacher_subject_assignments` row, add two new **editable columns** to that existing table:
- `Max Sections` — optional number, blank = uncapped.
- `Preferred Room` — optional picker, filtered to venues matching that subject's `required_venue_type`/`required_venue_subtype`.

The table currently only has a delete action per row (`handleDelete` → `deleteAssignmentAction`); this adds an edit affordance (inline cell edit, or a small "Edit" icon opening a lightweight popover) alongside it, backed by a new `updateAssignmentAction(id, { max_sections, preferred_venue_id })`. No new page, no new flow, no toggle needed — quota and room preference are just two more optional fields on the assignment row you already manage there. The engine still decides *which* section each teacher lands on, same as described in §5 below; the admin only ever sets a per-teacher cap and an optional room, from the same screen and the same row they already use to assign/remove that teacher's subjects.

Separately worth noting: there's already an existing, unrelated load-limit system in this screen — `maxTeachingHoursFullTime`/`maxTeachingHoursPartTime` (configurable via a gear icon, persisted to `localStorage` under `gradus_scheduling_policies`, **not** stored in the DB) plus `teacher.max_load_units` for credit units. That's a *total load across all subjects* cap, a different concept from the *per-subject section count* cap this spec adds — no overlap, just flagging so the two aren't confused during implementation.

## 5. Engine changes

### 5.1 Loading the new fields
`loadContext` in `lib/scheduling/engine.js` selects `teacher_subject_assignments` — add `max_sections, preferred_venue_id` to that `.select(...)`.

### 5.2 Respecting `max_sections`
`selectBestTeacher` (`lib/scheduling/loadBalancer.js`) currently ranks qualified teachers by load/day-count only. Needs a running counter — `assignedSectionCountByTeacherSubject: Map<"teacherId|subjectId", number>` — built into the existing running-entry index (`buildRunningEntryIndex`/`addEntryToRunningIndex` in `engine.js`, alongside `teacherLoad`) so it's already incrementally maintained as blueprints commit, the same pattern `teacherDays`/`teacherLoad` already use.

Ranking change: teachers currently under their `max_sections` cap for this subject sort before teachers at or over it. Teachers with no cap set (`max_sections = null`) are treated as always-under-cap (today's behavior). This is a **sort key**, not a filter — an over-cap teacher is still eligible if they're the only option, so a subject never fails purely because everyone hit their cap.

### 5.3 Respecting `preferred_venue_id`
`findAvailableVenue` (`lib/scheduling/venueMapper.js`) needs the selected teacher's preferred venue for this subject, so the caller (`patternResolver.js`'s various `resolve*` functions) must look it up from the assignment row and pass it through — teacher selection already happens before venue search in every resolver, so the data is available at the right point.

Implementation mirrors the pattern already used for Conference Hall this session: build a small preferred-venue candidate list and merge it **ahead of** the normal candidate pool in `findFirstFreeVenue`/`findFirstFreeVenuePreferNonLibrary` calls, so it's tried first but the normal pool is still the fallback if it's busy — not a separate gated tier.

### 5.4 Diagnostics
`getUnscheduledSlotDiagnostics` and the unscheduled-reason text should ideally note when a preferred room/teacher was tried and unavailable, so the "why was this unscheduled" report stays accurate instead of silently omitting that a preference existed. Nice-to-have, not required for correctness.

## 5.5 Section coverage indicator (UI, read-only)

Pure informational addition — no engine or schema impact beyond what's already in §3. For any subject where at least one assigned teacher has `max_sections` set, show a small badge:

- **Sections needing this subject** — count of active sections this term whose `(curriculum_version_id, year_level, semester)` matches the subject, mirroring the same matching logic `getSubjectsForSection` uses in `engine.js`.
- **Total quota assigned** — sum of `max_sections` across *every* teacher assigned to that subject this term, not just the one currently in view. The page already loads all term assignments (`getAllAssignments()` in `page.jsx`), so this is aggregation over data already fetched, not a new query.

If total quota < sections needing it: a soft warning ("Covers 2 of 3 sections — 1 will be freely assigned by the engine"). If it meets or exceeds it: a neutral/positive indicator, or nothing. If no teacher has set a quota at all for that subject: show nothing — that's just the default no-preference state.

**This is a warning, never a block.** Under-coverage isn't an error — the engine's fallback (§5.2) already handles it correctly — so this can't and shouldn't prevent saving. It exists purely so the admin sees, at configuration time, whether their quotas fully express their intent or leave some sections to the engine's free choice.

Requires one addition to the data layer: `subject-assignments`'s `page.jsx` doesn't currently fetch `sections` at all — needs that added to compute the "sections needing this subject" count.

## 6. Backward compatibility

Both fields default to `NULL`. Every existing `teacher_subject_assignments` row is unaffected until an admin explicitly sets a value. No migration of existing data required.

## 7. Open questions

- Both fields are always visible/editable per row now (no toggle needed, per §4) — confirm that's the preferred UX rather than hiding them behind an "advanced" disclosure to keep the table visually simple for the common no-preference case.
- Should editing `max_sections`/`preferred_venue_id` be inline-in-cell, or a small popover/modal per row? Inline is faster to use; popover is easier to add validation messaging to (e.g. "this room doesn't match the subject's venue type").
- `getAllAssignments()` currently only selects 5 columns — trivial to extend, just noting every call site that reads assignment rows needs the same update (the subject-assignments screen, and separately `loadContext` in `engine.js`).

## 8. Suggested implementation order

1. Schema migration (additive, safe, reversible).
2. Engine changes (5.1–5.3), tested against a scope where no preferences are set — must produce byte-identical scheduling behavior to today, since everything defaults to `NULL`.
3. UI changes: extend `getAllAssignments()`/`createAssignment()` to carry the two new fields, add the editable columns to the assigned-subjects table in `AssignmentList.jsx`, add `updateAssignmentAction`.
4. Test with real quota/room preferences on a known-tight case (e.g. a subject like ITELEC 2 with a scarce teacher) to confirm the fallback actually kicks in rather than silently failing.
