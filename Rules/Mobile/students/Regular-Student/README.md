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
2. Imported history incomplete:
- standing remains unresolved until complete records are imported

## 12. Regular Student Summary

Regular student journey is:
- authenticate -> import history -> regular standing confirmed -> wait for official classlist -> teacher Excel import -> posted grade tracking -> possible recognition.
