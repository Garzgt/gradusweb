# Regular Student Workflow In GRADUS

This guide explains in full detail how a Regular Student (continuing) works in GRADUS.

Reference documents:
- [../../gradus_info.txt](../../gradus_info.txt)
- [../../RulesAndGuidelines.txt](../../RulesAndGuidelines.txt)
- [../Color-Scheme.md](../Color-Scheme.md)

## 1. Definition

A Regular Student is a continuing student who passed all required prior subjects and follows standard curriculum progression without back subjects.

## 2. Core Characteristics

- Standing status is Regular after evaluation.
- Uses fixed section enrollment.
- Enrolled in full curriculum load for chosen section.
- No subject-by-subject cross-section selection in normal flow.
- Eligible for honors if criteria are satisfied.

## 3. Entry Flow (Continuing Student)

1. Student signs in with school account.
2. Student profile is completed or confirmed.
3. Student imports academic history from portal integration.
4. System validates imported records:
- subject code mapping
- units match
- grade format
- duplicate protection

## 4. Standing Evaluation For Regular Status

After import, system evaluates pass/fail progression.

Regular result when:
- all required lower-year subjects are passed
- no failed required subjects

System sets:
- standing_status = regular
- current_year_level = computed progression

## 5. Regular Enrollment Policy (Campus Rule)

Campus policy override:
- Regular students can submit LOI even if schedules are not yet done/published.
- Actual enrollment creation still requires:
- published schedule
- Program Coordinator Admin approval (department scope)

## 6. LOI Lifecycle For Regular Students

1. Student picks target section and submits LOI.
2. If schedule is unpublished:
- LOI saved as submitted_early or waiting_schedule.
3. After schedule publication:
- system validates selected section load and availability.
- LOI becomes ready_for_review.
4. Program Coordinator Admin reviews LOI.
5. Program Coordinator Admin approves or rejects with reason.
6. Super Admin may override decision when needed.

Suggested states:
- submitted_early
- waiting_schedule
- ready_for_review
- approved
- rejected
- enrolled

## 7. Enrollment Creation (Block Section)

On LOI approval:
1. System fetches published section subjects.
2. System inserts all section subjects as enrolled records in one transaction.
3. For first-year contexts, NSTP is included by policy (if applicable).

Regular constraints:
- one section
- full load
- no mixing from multiple sections

## 8. During Semester: Grades And Visibility

Teacher encoding behavior:
- component grades are encoded and computed
- records can be draft or posted

Regular student sees:
- posted results only
- no draft visibility
- realtime updates after teacher sync and posting

## 9. End-Of-Term Evaluation

1. Final grades are finalized for enrolled subjects.
2. GWA is computed from enrolled load.
3. Standing may be re-evaluated for next term.

If failures occur, next-term classification may become Irregular.

## 10. Recognition Path For Regular Students

Regular student can receive automatic recognition if:
- still regular
- full load carried
- no failing grade
- GWA within threshold

Thresholds:
- President list: 1.00 to 1.25
- Dean list: 1.26 to 1.75

Automation outputs:
- honor record creation
- certificate generation
- notifications
- recognition page publishing

## 11. Validation And Integrity Rules

- only school domain accounts
- student number auto-extracted
- enrollment from published schedules only
- no self-application for honors
- LOI uniqueness per term

## 12. Edge Cases

1. Early LOI submitted but schedule changes later:
- system revalidates load and capacity before approval.

2. Section no longer valid:
- Program Coordinator Admin rejects with reason and student resubmits LOI.

3. Imported history incomplete:
- standing remains unresolved until complete records are imported.

## 13. Regular Student Summary

Regular student journey is:
- authenticate -> import history -> regular standing confirmed -> submit LOI early/normal -> wait for published schedule gate -> program coordinator approval -> full section enrollment -> posted grade tracking -> possible recognition.
