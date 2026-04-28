# Student to Program Coordinator Flow (Agreed Changes)

## Scope
This document summarizes the agreed changes discussed for the irregular-student flow from student selection to program coordinator import.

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
  - Example max-load target used: 21 units.

## Scheduling and conflict-resolution (design)
- Generate candidate sections from published schedules.
- Select sections that avoid time conflicts while maximizing priority subjects.
- Provide conflict details if a perfect schedule is not possible.
- Mobile produces a draft plan only; final enrollment is handled by the coordinator.

## Advising form and teacher import
- The app generates a printable advising form (student-centric) after a conflict-free schedule is found.
- Student prints the advising form and submits the hard copy to the program coordinator.
- Teachers import subject-level Excel files to create their classlists for grading.
- After teacher import, grading can start and students can see live grades (attendance, quizzes, midterms, etc.).
- No direct enrollment from the student app; admin-controlled import remains the source of truth.

## Classlist PDF reference (from screenshot)
Header
- Official list of enrolled students, term and academic year.
Subject block
- Subject Code, Subject Title, Academic Units, Credit Units, Lab Units, Lab Hours, Mode, Faculty.
- Class Section, Year Level, Schedule(s).
Roster columns
- #, Student No, Full Name, Program, Gender, Level, OR No., Validation Date, Email, Contact.

## Teacher import file reference
- Sample Excel file used by teachers for classlist import: [Rules/Desktop/TeacherImport/35112_MS 323.xlsx](Rules/Desktop/TeacherImport/35112_MS%20323.xlsx).

## Teacher import template format (from sample)
- Sheet name: eClassRecord.
- Column range: A to J.
- Row 1 (system headers): number, StudentNo, StudentName, Sex, Event5, FG, Total, PS, WS, rawgrades.
- Rows 2 to 3: Event metadata for the Event5 column (example values: 542997, 2).
- Row 4 (display headers): #, StudentNo, Student Name, Sex, Midterm (Midterm is the Event5 label).
- Row 5: blank.
- Rows 6 to 8: Event detail rows under the Event5 column (example: 1, [Date], 100).
- Rows 9+: Student roster data (A-D required; E-J initially blank for grades).
- Teacher fills grades in the Event5 column and summary columns (FG, Total, PS, WS, rawgrades) as needed.

## Recommended advising form fields
Student info
- Student No, Full Name, Program, Year Level, AY + Semester.
Planned subjects table
- Subject Code, Subject Title, Units, Class Section, Schedule(s), Faculty (optional).
Signatures
- Student, Adviser/Program Coordinator, Date.

## Data and API notes (planned)
- Fetch published schedule entries for candidate section selection.
- Save draft irregular plans for coordinator review and print.

## Status
- Policy alignment completed (semester 1/2, year 1-4).
- Irregular eligibility logic and color semantics confirmed.
- Advising form layout and import flow confirmed.
- Implementation (prediction algorithm, conflict-resolution UI, API endpoints, PDF template) pending.
