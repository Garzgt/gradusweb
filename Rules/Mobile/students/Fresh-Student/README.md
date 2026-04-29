# Fresh Student Workflow In GRADUS

This guide explains in full detail how a Fresh Student works in GRADUS from registration to enrollment, grading visibility, and recognition.

Reference documents:
- [../../gradus_info.txt](../../gradus_info.txt)
- [../../RulesAndGuidelines.txt](../../RulesAndGuidelines.txt)
- [../Color-Scheme.md](../Color-Scheme.md)

## 1. Definition

A Fresh Student is a first-year, first-semester student with no prior college academic history at the institution.

Detection criteria:
- Student selects Continuing during registration.
- PSU portal evaluation scan via WebView returns a clean or empty result — no records found.
- System confirms student_type = fresh, standing_status = regular, current_year_level = 1.

## 2. Core Characteristics

- Detected via WebView evaluation scan returning a clean result.
- Automatically classified as Regular, Year 1.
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
5. Student selects registration type: Continuing.
6. App opens PSU portal evaluation page inside WebView.
7. Student scans their evaluation — result is clean or empty (no records).
8. System confirms Fresh classification.

## 4. Fresh Classification Logic

After WebView scan returns empty or clean result:
1. System confirms no prior academic history exists.
2. System sets:
- student_type = fresh
- standing_status = regular
- current_year_level = 1

If no active term is available:
- student is parked in pending-term state until Super Admin activates term.

## 5. Enrollment Policy For Fresh Students

Fresh follows Regular enrollment policy.

- Fresh students submit their Letter of Intent (LOI) through a Google Drive link provided by the institution outside GRADUS.
- Enrollment appears only after the official classlist is published and a teacher imports the Excel file.
- The app shows enrolled subjects after the teacher import is complete.

## 6. Official Classlist And Teacher Import

1. Main campus publishes the official classlist.
2. Teacher downloads the official list from the PSU portal.
3. Teacher imports the Excel classlist into the Gradus Desktop app.
4. Student sees enrolled subjects after import.

## 7. Schedule Rules Affecting Fresh Students

- Year 1 regular classes are blocked on Saturday.
- NSTP is treated separately from schedule grid blocks.
- Student timetable should still show complete enrolled load view, including NSTP entry context.

## 8. Grade Encoding And Student Visibility

Teacher workflow effects for Fresh students:
- Teachers encode attendance and component scores.
- Grades can be saved as draft or posted.

Student visibility:
- Fresh student sees posted grades only.
- Draft grades are hidden.
- If teacher encoded offline, updates appear only after sync and posting.

## 9. End-Of-Term Re-Evaluation

At the start of each new term:
1. App prompts the student to scan the PSU portal evaluation via WebView.
2. Scan now shows completed semester records.
3. If all subjects passed → standing remains Regular.
4. If failures exist → standing becomes Irregular.
5. New standing_evaluations record is written for the new term.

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
- Fresh student can complete profile but enrollment actions wait
2. Teacher import delayed:
- student remains in waiting state until import completes
3. WebView evaluation page not loading:
- prompt student to retry or check internet connection

## 12. Fresh Student Summary

Fresh student journey is:
- register -> select Continuing -> WebView scan returns empty -> confirmed Fresh (Regular Year 1) -> submit LOI via Google Drive link -> teacher Excel import -> posted grade viewing -> end-of-term re-scan -> possible reclassification -> possible honor recognition.
