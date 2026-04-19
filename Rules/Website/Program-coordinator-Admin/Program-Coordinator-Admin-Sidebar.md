# Program Coordinator Admin Sidebar Navigation

This document defines the recommended sidebar navigation for the Program Coordinator Admin role and explains each menu item.

## 1. Sidebar Structure (Recommended)

1. Dashboard
2. LOI Queue
3. Irregular Plan Queue
4. Enrollment Monitoring
5. Capacity Watch
6. Program Schedule View
7. Teacher Compliance
8. Student Records (Program Scope)
9. Escalations
10. Reports and Exports
11. Notifications
12. Profile
13. Logout

## 2. Navigation Tree With Explanations

### 2.1 Dashboard

Purpose:
- Provide a real-time overview of program operations.

What Program Coordinator sees:
- pending LOI count
- pending irregular-plan count
- approval aging alerts
- section-capacity pressure flags
- teacher grade posting completion for own program

Primary actions:
- open urgent queues
- resolve aged approvals
- escalate policy exceptions

### 2.2 LOI Queue

Submenus:
- Pending
- Approved
- Rejected
- Needs Escalation

Purpose:
- Process LOI submissions for regular and fresh students in own program.

What Program Coordinator can do:
- review LOI details
- validate section fit and capacity
- approve or reject with reason
- escalate policy exceptions to Super Admin

Policy note:
- final enrollment execution still follows published-schedule gating.

### 2.3 Irregular Plan Queue

Submenus:
- Pending Review
- Approved Plans
- Rejected Plans
- Correction Requested

Purpose:
- Review and decide irregular enrollment plans.

What Program Coordinator can do:
- validate prerequisites
- enforce no-advance-subject rule
- check unit caps and time conflicts
- approve or reject with clear subject-level guidance

Policy note:
- irregular plans cannot include advance subjects.

### 2.4 Enrollment Monitoring

Submenus:
- Queue Status
- Throughput
- Rejection Analytics

Purpose:
- Track operational health of enrollment decisions.

What Program Coordinator can do:
- monitor pending versus processed counts
- review average turnaround time
- identify repeating rejection causes

### 2.5 Capacity Watch

Purpose:
- Monitor section saturation and enrollment pressure.

What Program Coordinator can do:
- view low-seat and full-section alerts
- reroute recommendations to available sections
- coordinate with Super Admin when capacity adjustments are needed

### 2.6 Program Schedule View

Submenus:
- Section Schedules
- Teacher Schedules
- Venue Schedules

Purpose:
- View published schedules for validation during approvals.

What Program Coordinator can do:
- confirm offered sections and time slots
- verify subject-section availability before approval

Restriction:
- no schedule publication or global schedule editing.

### 2.7 Teacher Compliance

Submenus:
- Posting Progress
- Delayed Submissions
- Follow-up Queue

Purpose:
- Monitor grade posting discipline for own program.

What Program Coordinator can do:
- track draft vs posted completion by class
- follow up delayed submissions
- escalate chronic delays to Super Admin

### 2.8 Student Records (Program Scope)

Submenus:
- Student Lookup
- Enrollment History
- Decision History

Purpose:
- Provide context for accurate approval decisions.

What Program Coordinator can do:
- view student academic standing and prior decisions
- inspect prior rejections/corrections
- validate student program alignment

Restriction:
- program-scoped visibility only.

### 2.9 Escalations

Submenus:
- New Escalation
- Open Escalations
- Resolved

Purpose:
- Route exceptional cases to Super Admin.

What Program Coordinator can do:
- submit complete case context
- attach policy conflict notes
- track final Super Admin decision

### 2.10 Reports and Exports

Submenus:
- LOI Reports
- Irregular Plan Reports
- Capacity Reports
- Compliance Reports

Purpose:
- Export decision and monitoring reports for governance.

What Program Coordinator can do:
- export PDF/XLSX for own program
- generate weekly processing summaries
- prepare reports for meetings and audits

### 2.11 Notifications

Purpose:
- Centralize operational alerts.

Typical alerts:
- new submissions
- aging approval reminders
- capacity warnings
- escalation outcomes

### 2.12 Profile

Purpose:
- Manage personal account settings.

Typical actions:
- update profile data
- update avatar
- change password

### 2.13 Logout

Purpose:
- end session securely.

Expected behavior:
- clear session/token
- redirect to login page

## 3. Sidebar Visibility Rules

1. Program Coordinator sees only own program data and queues.
2. Super Admin-only modules are hidden (term activation, global scheduling, role management, system settings, audit logs).
3. Cross-program direct approvals are blocked.
4. Escalation is required for policy exceptions.

## 4. Recommended Sidebar Order Rationale

Order is optimized for daily coordinator operations:
1. Dashboard first for urgent queue visibility.
2. Approval queues placed next for immediate processing.
3. Monitoring and capacity modules follow for quality control.
4. Escalation and reporting modules support governance.
5. Personal/session items remain at bottom.

## 5. Quick Use Flow For Program Coordinator Admin

1. Open Dashboard and check urgent counts.
2. Process LOI queue first.
3. Process irregular plans with policy validation.
4. Review capacity pressure and approval aging.
5. Escalate exceptional cases with complete notes.
6. Track teacher compliance and export daily/weekly reports.
