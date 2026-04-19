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
- Subject-by-subject enrollment across available sections.
- Time conflict and unit-cap checks are required.
- Not eligible for honors while status remains Irregular.

## 3. Critical Campus Rules

1. Irregular students must wait for published schedules before final plan submission/enrollment.
2. Irregular students cannot take advance subjects.
- Example: student in 3rd year term context cannot enroll early in 4th year subjects even with low unit count.
3. Irregular plan approval is handled by Program Coordinator Admin for the student's department (Super Admin override allowed).

## 4. Entry Flow

1. Student signs in with school account.
2. Profile is completed/verified.
3. Student imports all available academic history.
4. System validates import correctness.

## 5. Standing Evaluation To Irregular

System marks Irregular when any required lower-year progression fails.

System computes:
- back subjects
- blocked subjects
- current eligible needed subjects (non-advance only)

## 6. Pre-Enrollment Phase (Before Schedule Publication)

Irregular students cannot finalize enrollment yet.

Allowed before publication:
- view deficits and needed subjects
- check advisement information
- prepare preferences

Not allowed before publication:
- final subject-section plan submission
- enrollment record creation

## 7. Published Schedule Gate

After schedules are published, irregular planning becomes available.

Publishing authority:
- Super Admin manages schedule generation/review/publication across all programs.

System builds recommendation from:
- needed retake subjects
- current-term subjects with satisfied prerequisites
- available published offerings
- teacher/room/time constraints
- student unit cap

## 8. No-Advance-Subject Enforcement

Filter rules for plan generation:
- exclude future-year or future-semester subjects
- include only eligible needed subjects for current progression and remediation

This rule is mandatory even when total selected units are low.

## 9. Irregular Plan Workflow

1. Student opens schedule assistance panel.
2. System shows eligible needed subjects and possible section offerings.
3. Student picks subject-section pairs.
4. System validates in realtime:
- prerequisite satisfied
- no time overlap
- section has capacity
- unit cap not exceeded
- no advance-subject violation
5. Student submits plan for review.
6. Plan status becomes pending_review.

## 10. Program Coordinator Review And Decision

Program Coordinator Admin checks:
- policy compliance
- load reasonability
- conflict status
- offered schedule consistency

Program Coordinator Admin actions:
- approve plan
- reject with clear revision notes

Super Admin action:
- override approval decision when necessary for institutional control.

## 11. Enrollment Creation (Per Subject-Section Pair)

After approval:
1. System inserts enrollment rows per approved subject-section pair.
2. Transaction should be atomic where possible.
3. Student receives confirmed final schedule mix.

Irregular outcome:
- student may appear in multiple section class lists.

## 12. During Semester: Grades And Visibility

Teacher grading behavior applies equally:
- encode components
- save draft/post

Irregular student visibility:
- posted grades only
- draft hidden
- realtime updates appear after teacher sync and posting

## 13. Path Back To Regular

After each term:
1. System re-evaluates standing.
2. If all required deficits are cleared and progression is normalized, status can return to Regular.

Once status returns to Regular and all honor criteria are met, recognition eligibility can resume in future terms.

## 14. Edge Cases

1. Subject offering unavailable for required back subject:
- mark as unresolved requirement
- carry over to next term planning

2. Capacity race condition during approval:
- rollback and require reselection if capacity is consumed before insert completion

3. Imported history incomplete:
- eligibility recommendations may be incomplete until import is corrected

## 15. Irregular Student Summary

Irregular student journey is:
- authenticate -> import history -> irregular standing -> wait for published schedules -> generate/submit non-advance plan -> program coordinator approval -> per-subject enrollment -> posted grade tracking -> re-evaluation toward regular standing.
