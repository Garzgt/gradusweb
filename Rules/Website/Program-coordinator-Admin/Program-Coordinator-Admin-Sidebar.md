# Program Coordinator Admin Sidebar Navigation

This document defines the revised sidebar navigation for the Program Coordinator Admin role after removing LOI and irregular plan approvals from Gradus.

## 1. Sidebar Structure

1. Dashboard
2. Program Schedule View
3. Notifications
4. Profile
5. Logout

## 2. Navigation Tree With Explanations

### 2.1 Dashboard

Purpose:
- Provide a quick overview of the published schedule status for the coordinator's program.

What Program Coordinator sees:
- published schedule status for own program (read-only)

Primary actions:
- open the Program Schedule View for section verification

### 2.2 Program Schedule View

Submenus:
- Section Schedules
- Teacher Schedules
- Venue Schedules

Purpose:
- View published schedules for own program for in-person student guidance.

Restriction:
- read-only access (no publishing or edits).

### 2.3 Notifications

Purpose:
- Centralize system alerts relevant to the coordinator.

Typical alerts:
- published schedule updates for own program

### 2.4 Profile

Purpose:
- Manage personal account settings.

Typical actions:
- update profile data
- update avatar
- change password

### 2.5 Logout

Purpose:
- End session securely.

Expected behavior:
- clear session/token
- redirect to login page

## 3. Sidebar Visibility Rules

1. Program Coordinator sees only own program data.
2. LOI, irregular approval, and advising form intake modules are removed — all intake is paper-based outside GRADUS.
3. Super Admin-only modules are hidden (term activation, global scheduling, role management, system settings, audit logs).
4. Cross-program data access is blocked.

## 4. Sidebar Order Rationale

1. Dashboard — quick schedule status check.
2. Program Schedule View — primary tool for student guidance.
3. Notifications — schedule updates.
4. Profile and Logout — personal/session controls at the bottom.

## 5. Quick Use Flow For Program Coordinator Admin

1. Open Program Schedule View to verify published sections for own program.
2. Use schedule data to guide students in person (outside GRADUS).
3. All advising form intake, validation, and forwarding to main campus is handled physically — nothing is logged inside GRADUS.
