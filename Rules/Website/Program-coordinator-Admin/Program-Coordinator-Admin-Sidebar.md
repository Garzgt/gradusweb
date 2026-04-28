# Program Coordinator Admin Sidebar Navigation

This document defines the revised sidebar navigation for the Program Coordinator Admin role after removing LOI and irregular plan approvals from Gradus.

## 1. Sidebar Structure (Recommended)

1. Dashboard
2. Advising Form Intake
3. Program Schedule View
4. Reports and Exports
5. Notifications
6. Profile
7. Logout

## 2. Navigation Tree With Explanations

### 2.1 Dashboard

Purpose:
- Provide a real-time overview of advising form intake and forwarding status.

What Program Coordinator sees:
- advising forms received (current term)
- advising forms forwarded to main campus
- items needing correction or missing fields
- published schedule status for the program

Primary actions:
- open the intake list
- follow up on missing information
- confirm forwarding status

### 2.2 Advising Form Intake

Submenus (recommended):
- Received
- Needs Correction
- Forwarded

Purpose:
- Track printed advising forms submitted by irregular students and prepare them for main campus processing.

What Program Coordinator can do:
- log receipt of a hard-copy advising form
- verify completeness (program, year level, semester, subjects, sections, signatures)
- mark as forwarded to main campus

Restriction:
- no in-system enrollment creation
- no classlist import

### 2.3 Program Schedule View

Submenus:
- Section Schedules
- Teacher Schedules
- Venue Schedules

Purpose:
- View published schedules for verification during form intake.

Restriction:
- read-only schedule access (no publishing or edits).

### 2.4 Reports and Exports

Purpose:
- Export advising form intake summaries for program records.

Typical exports:
- daily intake count
- forwarded vs pending totals

### 2.5 Notifications

Purpose:
- Centralize operational alerts.

Typical alerts:
- new form intake
- correction requests
- published schedule updates

### 2.6 Profile

Purpose:
- Manage personal account settings.

Typical actions:
- update profile data
- update avatar
- change password

### 2.7 Logout

Purpose:
- end session securely.

Expected behavior:
- clear session/token
- redirect to login page

## 3. Sidebar Visibility Rules

1. Program Coordinator sees only own program data.
2. LOI and irregular approval modules are removed.
3. Super Admin-only modules are hidden (term activation, global scheduling, role management, system settings, audit logs).
4. Cross-program data access is blocked.

## 4. Recommended Sidebar Order Rationale

Order is optimized for intake operations:
1. Dashboard first for intake visibility.
2. Advising form intake next for daily processing.
3. Schedule view for verification.
4. Reports for record-keeping.
5. Personal/session items at the bottom.

## 5. Quick Use Flow For Program Coordinator Admin

1. Open Dashboard and review new advising forms.
2. Verify form completeness and program alignment.
3. Forward validated forms to main campus.
4. Use schedule view for cross-checking when needed.
5. Export a daily summary if required.
