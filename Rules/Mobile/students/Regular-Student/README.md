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
3. System reads the first 4 digits of the student number to derive enrollment year.
4. System compares enrollment year against the current active term year to confirm regular standing.

## 4. Standing Evaluation For Regular Status

System derives standing from the student number year prefix. No academic history import is required.

Regular result when:
- student number enrollment year matches the expected cohort year for the current active term

System sets:
- standing_status = regular
- current_year_level = computed from enrollment year and current term year

## 5. Regular Enrollment Policy (Campus Rule)

- Regular students do not submit LOI in the app.
- Enrollment appears only after the official classlist is published and a teacher imports the Excel file.
- The app shows enrolled subjects after the teacher import is complete.

## 6. Official Classlist And Teacher Import

1. Main campus publishes the official classlist.
2. Teacher downloads the official list from the PSU portal.
3. Teacher imports the Excel classlist into the Gradus Desktop app.
4. Student sees enrolled subjects after import.

## 7. During Semester: Grades And Visibility

Teacher encoding behavior:
- component grades are encoded and computed
- records can be draft or posted

Regular student sees:
- posted results only
- no draft visibility
- realtime updates after teacher sync and posting

## 8. End-Of-Term Evaluation

1. Final grades are finalized for enrolled subjects.
2. GWA is computed from enrolled load.
3. Standing may be re-evaluated for next term.

If failures occur, next-term classification may become Irregular.

## 9. Recognition Path For Regular Students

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

## 10. Validation And Integrity Rules

- only school domain accounts
- student number auto-extracted
- enrollment visibility after teacher import
- no self-application for honors

## 11. Edge Cases

1. Teacher import delayed:
- student remains in waiting state until import completes
2. No active term available:
- standing evaluation is deferred until Super Admin activates a term

## 12. Regular Student Summary

Regular student journey is:
- authenticate -> profile -> standing confirmed via student number year prefix -> wait for official classlist (LOI submitted via separate system outside GRADUS) -> teacher Excel classlist import -> posted grade tracking -> possible recognition.
