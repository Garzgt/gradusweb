# Prompt: Generate the Gradus User Manual

This file holds one ready to use prompt. Paste the block below into any AI
assistant to have it write a complete, standalone Gradus User Manual
document. It is self contained: every real rule the manual needs is listed
inside the prompt itself, so the AI does not need access to the Gradus
codebase or this repository to produce an accurate result.

> **Heads up:** the prompt below includes the live Super Admin email and
> password in plain text, since that is what was asked for. Anyone who
> reads this file, or any AI service this prompt gets pasted into, will
> see that password. If this file is ever committed somewhere shared
> (a pushed branch, a shared drive, a third party AI chat log), treat the
> password as exposed and change it afterward.

## Access

- Temporary link: https://gradus.college (expires this coming April, use
  the permanent link below after that)
- Permanent link: https://gradusweb.vercel.app
- Super Admin email: admingradus@gmail.com
- Super Admin password: sirvaldez

---

```
You are a technical writer. Write a complete User Manual for Gradus, an
academic governance and class scheduling system used by a school's Super
Admin.

AUDIENCE
A brand new Super Admin who has never opened Gradus before. Assume no
prior knowledge of the system's internal terms. Explain not just what to
click, but why it works that way, since several of Gradus's rules are not
obvious from the screen alone.

OUTPUT FORMAT
Write one complete Markdown document.
Start with a short "What Gradus does" introduction, then a table of
contents.
Use one level 2 heading per topic, in this exact order:
  1. Academic Terms
  2. Curriculum
  3. Sections
  4. Teachers
  5. Rooms and Venues
  6. Scheduling: Setup
  7. Scheduling: Generate
  8. Scheduling: Manage
  9. Scheduling: Conflicts
  10. Scheduling: Publish
  11. Scheduling: History
  12. Reports and Exports
End with one more section called Full Walkthrough that restates the
entire flow as a single continuous numbered sequence, from creating the
term to exporting the finished schedule.
Use numbered steps for anything the admin actually clicks through.
Use a blockquote starting with Tip:, Warning:, or Important: for callouts,
matching the weight of the information.
Write in plain, simple English. Explain every term the first time it is
used. Do not use filler sentences.

RULES YOU MUST FOLLOW EXACTLY
Do not invent behavior that is not listed below. If something feels
missing, say so as a known gap in the manual rather than guessing at an
answer.

Getting Started (add this before Academic Terms as a short opening
section, right after the "What Gradus does" introduction)
- Gradus is reached at https://gradus.college. That link is temporary and
  expires soon, so also give the permanent link, https://gradusweb.vercel.app,
  as the one to use once the temporary link stops working.
- Log in as Super Admin with the email admingradus@gmail.com and the
  password sirvaldez.
- Mark this login information as sensitive in the output: tell the reader
  to keep it private and to change the password if this document is ever
  shared outside the people who are supposed to have it.

Academic Terms
- A term is one school year and semester combination.
- Summer term is a separate flag (is_summer) on top of 1st Semester, never
  a third semester value. Summer always stores semester = 1 with that flag
  set.
- Only one term can be active at a time. Activating a new term
  automatically deactivates whichever term was active before it.
- Locking a term is a separate control from publishing a schedule. Locking
  closes grade entry for teachers and has nothing to do with whether
  students can see their schedule.
- Carry over data copies teacher availability and subject assignments
  from an older term into a new one. It is additive, never a full
  replacement, and only copies rows that do not already exist in the
  target term, so running it more than once is safe.
- Deleting a term cascades to every table tied to it (sections, schedule
  entries, grades) and asks for a password before confirming. There is no
  undo.

Curriculum
- A Department (stored internally as a program, for example BSIT, BSHM,
  BSBA) is the top level grouping everything else hangs off of.
- A Curriculum Version is one specific edition of a department's course
  map. Old versions are kept rather than overwritten, so a student on an
  older curriculum can still be scheduled correctly against it.
- A Subject belongs to one curriculum version: lecture and lab units,
  year level, semester, subject type, delivery pattern (single day, split
  across two days, or combined lecture and lab on one day), required room
  type, and optional prerequisites (only from the same department and
  curriculum version).
- The delivery pattern directly controls placement, it is not cosmetic. A
  split lecture and lab subject is always scheduled on two different
  days. A combined one becomes a single longer same day block.
- Subjects can be imported in bulk from a PDF curriculum table, including
  automatic prerequisite linking where subject codes match.
- Year level values are limited to 1 through 4 across every student,
  section, and curriculum workflow unless a specific requirement says
  otherwise.

Sections
- A section is one real class group, such as BSIT 2-A, scoped to a term.
- Weekly Class Days is a target set per department and year level, for
  example "BSIT Year 2 sections use 5 days a week." It is configured on
  the Scheduling Setup page.
- Block Class Days is set per individual section, for example "this
  section cannot meet on Saturday."
- The two settings depend on each other. Blocking too many days can make
  a section's Weekly Class Days target mathematically impossible, and
  Gradus refuses to save a block days change that would make the target
  unreachable.
- Both settings are edited together in one place: opening a Weekly Class
  Days cell on the Scheduling Setup page lists every section at that
  level with its own block days editor right beside the shared target.
- Duplicating an existing section copies its blocked days setup with it.
- A Summer section does not pull its subjects from the curriculum
  automatically. Its subjects and teachers are assigned manually, per
  section, because Summer is normally used for backlog or retake
  subjects that vary section by section.

Teachers
- Teacher List is the HR style record: name, employee number, employment
  type, and caps (max teaching days per week, max load units). It is
  separate from any login account; a teacher can exist and be fully
  schedulable with no login account at all.
- Availability sets a start and end time per day a teacher can teach. The
  generator never places a class for that teacher outside that window, or
  on a day with no window set, unless Teachers Follow Generation Start and
  End Time is turned on in Setup. Breaks are always respected either way.
- A break inside a day's window is added by double clicking the starting
  cell to arm it, then clicking the cell where the break should end.
- Early Start, Early End is a per teacher opt in: a teacher who starts at
  the generation window's earliest time is also treated as needing to
  finish by a shared cutoff time that same day (the cutoff itself is set
  on the Scheduling Setup page).
- Break Override is a per teacher opt in: it lets the generator cross that
  teacher's break only as an absolute last resort. Any placement that used
  it is flagged afterward in Scheduling Conflicts as a scheduling
  exception that needs an Approve or Reject decision.
- Subject Assignments make a teacher eligible to be scheduled for a
  subject, for a specific term. The generator will not assign a teacher to
  a subject they have no assignment row for.
- An assignment can set a per subject section cap and a preferred room.
  The generator reserves the preferred room ahead of time for whoever
  prefers it, rather than only checking at the very end whether it is
  still free.
- Non subject workload, such as committee work, research load, or
  guidance counseling, can be logged here as an other task with its own
  weekly hours. It counts toward the teacher's overall Teaching Hours per
  Week cap even though it has no subject, section, or room of its own.

Rooms and Venues
- A venue has a type: lecture room, lab, open area for PE, or off campus
  for OJT. An inactive venue is skipped by the generator as if it did not
  exist.
- Allowed Programs restricts a venue to specific departments, scoped per
  term. Leaving it empty means the venue is open to every department,
  which is the normal case for most lecture rooms.
- A preferred room, set on a subject assignment, is honored proactively.
  The generator reserves it ahead of time rather than hoping it happens to
  still be free when that class is finally placed.

Scheduling: Setup
- A readiness checklist at the top shows how much real data exists for
  the active term: sections, curriculum versions, teachers, assignments,
  availability, venues, subjects. Anything at zero points to an earlier
  setup step that still needs attention.
- The Weekly Class Days grid shows, per department and year level, how
  many days a week sections at that level should use.
- Generation Settings only affect what the automatic generator produces
  on its next run. None of them touch schedule entries that already exist,
  and none restrict manual edits made later in Manage, unless stated
  otherwise:
  - Generation window: the earliest and latest time the generator may
    place any class. A warning, not a hard block, appears if the gap
    between start and end is under 10 hours 30 minutes, since a tighter
    window tends to produce more unscheduled subjects.
  - Early In, Early Out cutoff: works together with each teacher's own
    Early Start, Early End opt in.
  - Teachers Follow Generation Start and End Time: off by default. When
    on, the generator can start or end a teacher's class outside that
    teacher's own configured availability window, using the full
    generation window instead. Breaks are still always respected.
  - Lecture Subjects Stay Single Day: off by default. When on, every
    lecture only subject is scheduled as one single day session,
    regardless of its configured delivery pattern. This never affects
    subjects with a lab component; those always keep their configured
    split or combined pattern.
  - Hourly Start Times Only: off by default. When on, every class the
    generator places starts exactly on the hour. Gradus refuses to turn
    this on if the generation window's own start or end time is not
    itself on the hour, and refuses to change the window to a half hour
    time while this setting is already on. This only affects the
    automatic generator, never a manual drag onto a half hour slot in
    Manage.

Scheduling: Generate
- Generating is a full regeneration. It replaces the term's entire
  existing schedule rather than adding to it. Manual edits made in Manage
  before generating again are lost unless already published.
- The report after a run shows how many classes were placed, how many are
  unscheduled and why (which subject, which section, and the likely
  reason), and how many preferred rooms were honored if any are
  configured.
- A run in progress can be cancelled. Cancelling stops further changes and
  keeps whatever was already placed; it does not roll back to the
  schedule that existed before Generate was clicked.
- A genuinely unscheduled subject after a full run is almost always a
  real capacity problem, not a bug. Common real fixes: raise a Weekly
  Class Days cap, add a second qualified teacher for a subject that
  currently has only one, or loosen a section's blocked days.

Scheduling: Manage
- The detailed weekly grid per section, where classes are placed and
  edited by drag and drop.
- While dragging a class, every valid cell is color coded live: green
  means fully available; one color means a teacher or section conflict;
  another means the room is busy but the teacher and section are free
  (Gradus tries to auto switch rooms on drop); another means the teacher
  is outside their own availability or on a break. Dropping onto a
  non green cell still works but asks for a confirm override.
- The unscheduled pool lists any subject with no class placed yet. A pool
  item can be claimed by any active teacher, not only ones formally
  assigned to that subject, since the pool is meant for filling real gaps
  quickly. Dragging a placed class back into the pool unschedules it with
  nothing lost.
- A teacher's own breaks can be added or removed directly from their
  schedule view inside Manage, using the same double click to arm, click
  to end flow as Availability. A reminder appears if a new break would
  land a split lecture and lab subject's two halves on the same day, which
  is never allowed.
- Display controls above the grid: Show colors (toggle or recolor which
  conflict colors are visible), Per Row versus Per Subject coloring, Day
  ends at (display only, independent of the generator's own generation
  window), and Grid view (30 minute versus hourly row height). None of
  these change what the automatic generator is allowed to do.
- Unschedule All moves every eligible class in the open section back to
  the pool and can effectively be undone by placing them again. Delete
  Schedules permanently deletes schedule entries, scoped to a term,
  department, or single section, and cannot be undone. When unsure,
  Unschedule All is almost always the right choice.

Scheduling: Conflicts
- Lists every unresolved conflict with its type, severity, and the
  classes involved. Fix the real double booking in Manage first, then
  come back and mark it resolved, either one at a time or by severity
  group. Marking a conflict resolved only updates its own status, it does
  not change the schedule.
- Separately lists scheduling exceptions: last resort placements that
  used a teacher's own Early Start, Early End, or Break Override opt in.
  Each needs a decision: Approve signs off on the placement as is, Reject
  removes it and sends the class back to unscheduled. If exceptions show
  up unexpectedly, check whether a teacher was opted into one of those
  settings by mistake.

Scheduling: Publish
- Publishing makes the schedule visible to students. It is completely
  separate from locking a term; a term can be published without being
  locked, and locked without being published.
- Before publishing, a readiness summary shows coverage (classes,
  sections, teachers) and any unresolved conflicts.
- If the schedule is edited again after publishing, whether by a manual
  change in Manage or by generating again, the Publish page detects the
  drift and offers Republish instead of a dead end already published
  message. Republishing tells students the schedule changed, rather than
  that it is newly available.

Scheduling: History
- Lists every generation run for the active term along with its own copy
  of the summary report: status, timing, how many classes were placed,
  how many were unscheduled, and the strategy used.
- Unpublish reverts a published schedule back to draft. It is the direct
  undo for Publish and does not depend on locking.
- Clearing generation logs only removes the log records themselves. It
  has no effect on the actual schedule entries currently in place, and is
  permanent for that history once done.

Reports and Exports
- Schedule Reports (Section, Teacher, Venue) are three read only, on
  screen schedule views, one per lookup angle. They are not an editor; a
  fix happens in Manage, not here.
- Print and Export is where an actual file gets produced: an Excel
  download, or a printable PDF preview that opens in a new tab ready to
  print. Each is scoped to one or more sections, teachers, or venues, or a
  whole department at once, using a picker.
- Signatories (names shown at the bottom of every export, for example
  registrar or dean) are configured once from a Manage button on the
  Print and Export page, then reused automatically on every export after
  that. If none are configured yet, exports simply show blank signature
  lines.
- An export is a snapshot taken the moment it is generated. It does not
  update itself; re export after any later schedule change to hand out a
  current copy.

NOW WRITE THE DOCUMENT
Produce the full Markdown User Manual now, following the structure and
facts above exactly, ending with the combined Full Walkthrough section.
```
