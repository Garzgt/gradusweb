# Irregular Student Workflow In GRADUS

This guide explains in full detail how an Irregular Student works in GRADUS.

Reference documents:
- [../../gradus_info.txt](../../gradus_info.txt)
- [../../RulesAndGuidelines.txt](../../RulesAndGuidelines.txt)
- [../Color-Scheme.md](../Color-Scheme.md)

## 1. Definition

An Irregular Student is a continuing student with failed or unmet required subjects that break standard curriculum progression.

## 2. Core Characteristics

- Standing status is Irregular after evaluation.
- Has back subjects for retake.
- Has blocked subjects due to unmet prerequisites.
- No fixed block section requirement.
- Subject-by-subject planning across available sections.
- Time conflict and unit-cap checks are required.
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
3. Student taps the irregular advising section on the dashboard.
4. App opens the PSU portal evaluation page inside a built-in WebView.
5. Student reviews their evaluation results as a reference to identify retakeable subjects.

## 5. Evaluation Viewer And Eligibility Reference

The WebView opens the official PSU portal evaluation page for the student to view.
No data is extracted or stored in GRADUS from this page. It is a reference tool only.

Color semantics on the PSU evaluation page (student reads these manually):

| Color | Meaning | Eligibility effect |
| --- | --- | --- |
| Blue (passed/credited) | Passed/credited subject | Satisfies prerequisite |
| Yellow (INC) | Incomplete grade | Satisfies prerequisite |
| Black (failed/dropped) | Failed or dropped | Does not satisfy prerequisite |
| White/default | Not credited | Does not satisfy prerequisite |

After reviewing the evaluation page, the student proceeds in GRADUS to select subjects.
GRADUS applies the following rules to the student's selections:
- Prerequisites are satisfied by Blue or Yellow entries (student confirms based on what they saw).
- Same-semester rule: only current-term subjects are eligible.
- No-advance rule: future-year or future-semester subjects are excluded.

GRADUS outputs based on student selections:
- back subjects (retake)
- blocked subjects (missing prereqs)
- eligible subjects for this term

## 6. Priority And Unit Rules

- Priority A: back subjects from the previous 2nd semester (retakes) scheduled first.
- Priority B: current-year 2nd semester subjects allowed only if prerequisites are satisfied.
- Unit cap is enforced (example target: 21 units).
- Conflict-free schedule is required before advising form generation.

## 7. Schedule Build And Conflict Check

1. Student selects subject-section pairs.
2. System validates:
- prerequisite satisfied
- no time overlap
- section capacity (if provided)
- unit cap not exceeded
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

## 11. Path Back To Regular

After each term:
1. System re-evaluates standing.
2. If all required deficits are cleared and progression is normalized, status can return to Regular.

Once status returns to Regular and all honor criteria are met, recognition eligibility can resume in future terms.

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
- authenticate -> profile -> advising section -> portal evaluation viewer (reference only) -> student identifies retakeable subjects -> eligibility + conflict-free plan in GRADUS -> advising form download -> submit hard copy to program coordinator -> coordinator forwards to main campus -> teacher Excel classlist import -> posted grade tracking -> re-evaluation toward regular standing.
