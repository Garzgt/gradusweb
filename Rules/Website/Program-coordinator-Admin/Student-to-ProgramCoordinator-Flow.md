# Student to Program Coordinator Flow (Agreed Changes)

## Scope
This document summarizes the agreed changes discussed for the irregular-student flow from student selection to program coordinator advising form intake and forwarding.

## Academic policy constraints
- Semesters are limited to 1 and 2 only. Do not show or validate Summer (semester 3).
- Year level values are limited to 1 through 4.

## Student-side flow (mobile/web)
- Keep Google login and onboarding.
- Remove enrollment submission from the student app; the app is for recommendation and planning only.
- Use PSU evaluation page semantics to identify eligible subjects:
  - Blue rows (credited) are passed.
  - Black rows are failed/dropped.
  - Yellow rows are INC and do not block prerequisites.
  - White/default rows are not credited.
- Eligibility and selection rules:
  - Priority A: back subjects from the previous 2nd semester (retakes) are scheduled first.
  - Priority B: current-year 2nd semester subjects are allowed only if prerequisites are satisfied.
  - Same-semester policy: only current-semester subjects are selected for the current term.
  - Maximum unit load: 23 units per semester (enforced cap).

## Scheduling and conflict-resolution (design)
- Generate candidate sections from published schedules.
- Select sections that avoid time conflicts while maximizing priority subjects.
- Provide conflict details if a perfect schedule is not possible.
- Mobile produces a draft plan only; final classlist creation is handled outside Gradus (main campus). The coordinator validates and forwards the printed advising form.

## Advising form and teacher import
- The app generates a printable advising form (student-centric) after a conflict-free schedule is found.
- Student prints the advising form and submits the hard copy to the program coordinator.
- Teachers import subject-level Excel files to create their classlists for grading. See [Teacher Import Template Format](../../Desktop/teacher/README.md) for the expected file structure.
- After teacher import, grading can start and students can see live grades (attendance, quizzes, midterms, etc.).
- No direct enrollment from the student app; classlist creation and official enrollment are handled outside Gradus by main campus.

## Classlist PDF reference (from screenshot)
Header
- Official list of enrolled students, term and academic year.
Subject block
- Subject Code, Subject Title, Academic Units, Credit Units, Lab Units, Lab Hours, Mode, Faculty.
- Class Section, Year Level, Schedule(s).
Roster columns
- #, Student No, Full Name, Program, Gender, Level, OR No., Validation Date, Email, Contact.

## Recommended advising form fields
Student info
- Student No, Full Name, Program, Year Level, AY + Semester.
Planned subjects table
- Subject Code, Subject Title, Units, Class Section, Schedule(s), Faculty (optional).
Signatures
- Student, Adviser/Program Coordinator, Date.

## Data and API notes (planned)
- Fetch published schedule entries for candidate section selection.
- Save draft irregular plans for student printing and coordinator intake logging.

## Status
- Policy alignment completed (semester 1/2, year 1-4).
- Irregular eligibility logic and color semantics confirmed.
- Advising form layout confirmed.
- Program Coordinator approval of LOI and irregular plans removed from Gradus (see Removal-Plan.md). Coordinator role is now advising form intake and forwarding only.
- Teacher import template detail moved to Rules/Desktop/teacher/README.md.
- Color semantics and Priority A/B subject selection logic promoted to gradus_info.txt (canonical rules).
- Implementation (prediction algorithm, conflict-resolution UI, API endpoints, PDF template) pending.
