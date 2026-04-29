# Regular Student Workflow In GRADUS

This guide explains in full detail how a Regular Student (continuing) works in GRADUS.

Reference documents:
- [../../gradus_info.txt](../../gradus_info.txt)
- [../../RulesAndGuidelines.txt](../../RulesAndGuidelines.txt)
- [../Color-Scheme.md](../Color-Scheme.md)

## 1. Definition

A Regular Student is a continuing student who passed all required prior subjects and follows standard curriculum progression without back subjects.

## 2. Core Characteristics

- Standing status is Regular after WebView evaluation scan.
- Uses fixed section enrollment.
- Enrolled in full curriculum load for chosen section.
- No subject-by-subject cross-section selection in normal flow.
- Eligible for honors if criteria are satisfied.

## 3. Entry Flow (Continuing Student)

1. Student signs in with school account.
2. Student profile is completed or confirmed.
3. Student selects registration type: Continuing.
4. App opens PSU portal evaluation page inside WebView.
5. Student scans their evaluation — all subjects show as passed or credited.
6. System classifies student as Regular.

## 4. Standing Evaluation For Regular Status

System determines Regular standing from the WebView evaluation scan result.

Regular result when:
- PSU portal evaluation scan shows all required subjects passed or credited with no failures.

System sets:
- standing_status = regular
- current_year_level = computed from completed curriculum records

## 5. Regular Enrollment Policy (Campus Rule)

- Regular students submit their Letter of Intent (LOI) through a Google Drive link provided by the institution outside GRADUS.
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

## 8. End-Of-Term Re-Evaluation

At the start of each new term:
1. App prompts the student to scan the PSU portal evaluation via WebView.
2. Scan reflects grades from the just-completed semester.
3. If all subjects still passed → standing remains Regular.
4. If failures exist → standing becomes Irregular.
5. New standing_evaluations record is written for the new term.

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
3. WebView evaluation page not loading:
- prompt student to retry or check internet connection

## 12. Regular Student Summary

Regular student journey is:
- authenticate -> profile -> select Continuing -> WebView scan shows all passed -> Regular standing confirmed -> submit LOI via Google Drive link -> teacher Excel classlist import -> posted grade tracking -> end-of-term re-scan -> possible reclassification -> possible recognition.
