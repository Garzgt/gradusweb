# Irregular Student Workflow In GRADUS

This guide explains in full detail how an Irregular Student works in GRADUS.

Reference documents:
- [../../gradus_info.txt](../../gradus_info.txt)
- [../../RulesAndGuidelines.txt](../../RulesAndGuidelines.txt)
- [../Color-Scheme.md](../Color-Scheme.md)

## 1. Definition

An Irregular Student is a continuing student with failed or unmet required subjects that break standard curriculum progression.

## 2. Core Characteristics

- Standing status is Irregular after WebView evaluation scan.
- Has back subjects for retake.
- Has blocked subjects due to unmet prerequisites.
- No fixed block section requirement.
- Subject-by-subject planning across available sections.
- Time conflict checks are required.
- Not eligible for honors while status remains Irregular.

## 3. Critical Campus Rules

1. Semesters are limited to 1 and 2 only, year level is limited to 1 through 4.
2. The PSU evaluation page is the source of truth for eligibility.
3. INC does not block prerequisite progression.
4. Irregular students cannot take advance subjects.
5. Advising form is required; the app does not create enrollment records.

## 4. Entry Flow

1. Student signs in with school account.
2. Profile is completed or verified.
3. Student selects registration type: Continuing.
4. App opens PSU portal evaluation page inside WebView.
5. Student scans their evaluation — failed or incomplete subjects are detected.
6. System classifies student as Irregular.
7. Student is directed to the dashboard with advising features available.

## 5. Evaluation Scan And Eligibility

The WebView opens the official PSU portal evaluation page for the student to scan and review.

Color semantics on the PSU evaluation page (student reads these manually):

| Color | Meaning | Eligibility effect |
| --- | --- | --- |
| Blue (passed/credited) | Passed/credited subject | Satisfies prerequisite |
| Yellow (INC) | Incomplete grade | Satisfies prerequisite |
| Black (failed/dropped) | Failed or dropped | Does not satisfy prerequisite |
| White/default | Not credited | Does not satisfy prerequisite |

After the scan classifies the student as Irregular, the advising section becomes available in the dashboard. The student reopens the WebView evaluation viewer in the advising section to identify which subjects are available for retake.

GRADUS applies the following rules to the student's selections:
- Prerequisites are satisfied by Blue or Yellow entries.
- Same-semester rule: only current-term subjects are eligible.
- No-advance rule: future-year or future-semester subjects are excluded.

GRADUS outputs based on student selections:
- back subjects (retake)
- blocked subjects (missing prereqs)
- eligible subjects for this term

## 6. Priority Rules

- Priority A: back subjects from failed semesters (retakes) scheduled first.
- Priority B: current-year semester subjects allowed only if prerequisites are satisfied.
- Conflict-free schedule is required before advising form generation.

## 7. Schedule Build And Conflict Check

1. Student selects subject-section pairs in the advising dashboard.
2. System validates:
- prerequisite satisfied
- no time overlap
- section capacity (if provided)
- no-advance rule
3. If conflicts exist, student must revise selections.

## 8. Advising Form Generation

1. When selections are conflict-free, the app generates the advising form.
2. Student downloads and prints the form.
3. Student submits the hard copy to the program coordinator.
4. Program coordinator forwards the form to main campus for official classlisting.

## 9. Official Classlist And Teacher Import

1. Main campus publishes the official classlist.
2. Teacher downloads the official list from the PSU portal.
3. Teacher imports the Excel classlist into the Gradus Desktop app.
4. Student sees enrolled subjects after import.

## 10. During Semester: Grades And Visibility

Teacher grading behavior applies equally:
- encode components
- save draft/post

Irregular student visibility:
- posted grades only
- draft hidden
- realtime updates appear after teacher sync and posting

## 11. End-Of-Term Re-Evaluation

At the start of each new term:
1. App prompts the student to scan the PSU portal evaluation via WebView.
2. Scan reflects updated grades from the just-completed semester.
3. If all deficits are cleared and progression is normalized → standing returns to Regular.
4. If failures remain → standing stays Irregular.
5. New standing_evaluations record is written for the new term.

Once status returns to Regular and all honor criteria are met, recognition eligibility resumes.

## 12. Edge Cases

1. Published schedule not available:
- show eligibility and allow planning, but block advising form download
2. Subject offering unavailable for required back subject:
- mark as unresolved requirement
- carry over to next term planning
3. Conflict or duplicate subject detected:
- require correction before advising form generation
4. Evaluation page not loading in WebView:
- prompt student to retry or check internet connection

## 13. Irregular Student Summary

Irregular student journey is:
- authenticate -> profile -> select Continuing -> WebView scan detects failures -> classified Irregular -> dashboard with advising features -> WebView evaluation viewer for retake identification -> conflict-free subject plan -> advising form download -> submit hard copy to program coordinator -> coordinator forwards to main campus -> teacher Excel classlist import -> posted grade tracking -> end-of-term re-scan -> possible return to Regular standing.
