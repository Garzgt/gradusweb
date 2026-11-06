<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Gradus Academic Domain Constraints

- Summer term support exists (added 2026-11) but is NOT modeled as
  "semester 3" — the `semester` column stays limited to 1 and 2 everywhere,
  always. Summer is a separate `academic_terms.is_summer` boolean flag
  instead; a Summer term simply stores `semester = 1` under that flag. Do
  not add a semester value of 3 anywhere — if you see one, it's a bug.
- A Summer section's subjects/teachers are manually assigned per section
  (via the `section_subject_offerings` table, set up through the Sections
  page) rather than derived from curriculum_version_id/year_level/semester
  — this is intentional for backlog/retake offerings, not a workaround to
  "fix." The generation engine (`lib/scheduling/engine.js`) branches on
  `is_summer` to read from this table instead of the normal curriculum join.
- Year level values across student, section, and curriculum workflows must be limited to 1 through 4 unless an explicit requirement says otherwise.
- When legacy snippets show year levels 5/6, treat them as stale and update to current policy.
