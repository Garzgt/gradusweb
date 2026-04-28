# Department Admin / Program Coordinator In GRADUS

This document defines the revised responsibilities, permissions, and workflows for Department Admins acting as Program Coordinators after removing LOI and irregular approvals from Gradus.

## 1. Role Identity

Role name:
- Department Admin / Program Coordinator

Account count:
- 4 accounts total

Program assignments:
- BSIT Program Coordinator Admin
- BSBA Program Coordinator Admin
- BEED Program Coordinator Admin
- BSHM Program Coordinator Admin

## 2. Scope Of Authority

Program Coordinator scope is department-limited.

Each coordinator can operate only within own program for:
- advising form intake and forwarding
- read-only schedule verification
- student guidance for corrections

Program Coordinator cannot:
- approve LOIs or irregular plans inside Gradus
- create enrollments or import classlists
- publish schedules globally
- activate/deactivate academic term
- override actions in other departments

## 3. Core Responsibilities

1. Advising Form Intake (Irregular)
- receive printed advising forms
- log receipt and validate completeness

2. Validation and Forwarding
- verify program, year level, semester, subject codes, and sections
- forward complete forms to main campus for official classlisting

3. Student Guidance
- request corrections for missing or invalid data
- explain next steps and timelines

4. Program Schedule Reference
- verify sections and time slots against the published schedule

## 4. Advising Form Intake Workflow (Program Scope)

1. Receive printed advising form from the student.
2. Validate completeness (student info, program, year level, semester, subjects, sections, signatures).
3. Cross-check subject sections against the published schedule.
4. Mark as forwarded to main campus for official classlisting.
5. Return to student for correction if incomplete or invalid.

## 5. Decision Standards

### 5.1 Accept When
- form is complete and signed
- program/year/semester match the student
- sections exist in the published schedule

### 5.2 Return For Correction When
- missing required fields or signatures
- subject or section does not exist for the term
- schedule for the term is not yet published

## 6. Program Coordinator Dashboard Must Show

1. Advising forms received
2. Advising forms forwarded to main campus
3. Forms needing correction
4. Published schedule status (read-only)

## 7. Access Boundaries

Allowed:
- track advising form intake for own program
- view published schedules (read-only)

Restricted:
- no enrollment creation
- no classlist import
- no global scheduling
- no term activation
- no cross-program actions

## 8. Audit And Compliance Requirements

Each intake record should log:
- student_no
- program
- term
- received_at
- forwarded_at
- handler

For corrections:
- correction reason is required

## 9. Common Edge Cases

1. Form uses a section that is not published
- hold and request correction once schedule is published

2. Form has conflicts or duplicate subjects
- return for correction even if the app should have filtered conflicts

3. Missing signatures or incomplete fields
- return for correction before forwarding

4. Program mismatch
- return to student with guidance

## 10. Program Coordinator Daily Checklist

1. Review new advising forms.
2. Validate and forward complete forms.
3. Return incomplete forms with clear correction notes.
4. Track forwarded totals for the day.

## 11. Program Coordinator Success Metrics

1. Form turnaround time
2. Low correction rate
3. Accurate forwarding to main campus

## 12. Coordination With Other Roles

With Main Campus:
- forward validated advising forms
- confirm official classlist publication

With Teachers:
- teachers import official classlists from the PSU portal into the Gradus Desktop app

With Students:
- provide correction requests and status updates
