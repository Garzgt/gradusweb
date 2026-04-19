# Fresh Student Workflow In GRADUS

This guide explains in full detail how a Fresh Student works in GRADUS from registration to enrollment, grading visibility, and recognition.

Reference documents:
- [../../gradus_info.txt](../../gradus_info.txt)
- [../../RulesAndGuidelines.txt](../../RulesAndGuidelines.txt)
- [../Color-Scheme.md](../Color-Scheme.md)

## 1. Definition

A Fresh Student is a first-year, first-semester student with no prior college academic history in the institution.

Typical criteria:
- Student number admission year matches active term year.
- Active term is first semester.
- No imported historical grades required for standing decision.

## 2. Core Characteristics

- Automatically classified as Regular.
- Assigned year level 1.
- Uses section-based enrollment (block section).
- Carries full curriculum load for selected section.
- NSTP is included in enrollment load but not shown as regular timetable block in scheduling grid.
- Eligible for honors if all honor criteria are met.

## 3. Registration And Account Setup

1. Student opens GRADUS and clicks Google Sign-In.
2. Only school domain email is accepted.
3. Student number is auto-extracted from email prefix.
4. Student completes profile:
- first name
- middle name
- last name
- program
- contact number
5. System stores student record.

## 4. Fresh Classification Logic

After profile completion:
1. System checks if an active academic term exists.
2. System reads active term year and semester.
3. If fresh conditions are satisfied, system sets:
- student_type = fresh
- standing_status = regular
- current_year_level = 1
- academic_history_status = not_applicable

If no active term is available:
- student is parked in pending-term state until Super Admin activates term.

## 5. Enrollment Policy For Fresh Students

Fresh follows Regular enrollment policy.

Campus policy behavior:
- Fresh/Regular students can submit LOI early even if schedules are not yet published.
- Actual enrollment records are still created only after published schedule and Program Coordinator Admin approval (Super Admin override allowed).

Recommended LOI status flow:
- submitted_early
- waiting_schedule
- ready_for_review
- approved
- enrolled

## 6. Fresh LOI Flow

1. Student selects target section for current term.
2. Student submits LOI.
3. System performs basic checks:
- one LOI per student per term
- section belongs to correct program/year context
- student standing is regular
4. If schedule is not yet published:
- LOI is saved as waiting_schedule.
5. When schedule is published:
- LOI moves to ready_for_review.
6. Program Coordinator Admin (department scope) reviews and approves.
7. Super Admin may override decision when needed.

## 7. Enrollment Creation

After approval:
1. System fetches all published section subjects.
2. System includes required NSTP subject for first-year context.
3. System creates enrollment rows in one transaction.

Fresh enrollment behavior:
- full load
- fixed section
- no cross-section mixing

## 8. Schedule Rules Affecting Fresh Students

- Year 1 regular classes are blocked on Saturday.
- NSTP is treated separately from schedule grid blocks.
- Student timetable should still show complete enrolled load view, including NSTP entry context.

## 9. Grade Encoding And Student Visibility

Teacher workflow effects for Fresh students:
- Teachers encode attendance and component scores.
- Grades can be saved as draft or posted.

Student visibility:
- Fresh student sees posted grades only.
- Draft grades are hidden.
- If teacher encoded offline, updates appear only after sync and posting.

## 10. Recognition Path

Fresh student can qualify for recognition when all are true:
- standing remains regular
- full academic load is carried
- no failing grade
- GWA is within honor threshold

Honor bands:
- President list: 1.00 to 1.25
- Dean list: 1.26 to 1.75

If eligible:
- honor record is created
- certificate is generated
- notification is sent
- recognition page publishes result

## 11. Edge Cases

1. No active term yet:
- Fresh student can complete profile but enrollment actions wait.

2. LOI submitted before publication:
- Allowed by campus policy.
- Enrollment creation still waits for published schedule.

3. Section reaches capacity:
- Program Coordinator Admin can reject and request resubmission to another section.

## 12. Fresh Student Summary

Fresh student journey is:
- register -> auto-classify regular -> submit LOI -> wait/validate schedule publication -> program coordinator approval -> full-load enrollment -> posted grade viewing -> possible honor recognition.
