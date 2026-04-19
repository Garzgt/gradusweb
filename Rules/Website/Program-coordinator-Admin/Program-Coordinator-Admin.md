# Department Admin / Program Coordinator In GRADUS

This document defines the full responsibilities, permissions, and workflows for Department Admins acting as Program Coordinators.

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
- LOI review and approval
- irregular enrollment-plan review and approval
- enrollment queue monitoring
- teacher compliance monitoring for assigned program

Program Coordinator cannot:
- publish schedules globally
- activate/deactivate academic term
- override approvals in other departments
- bypass super-admin governance controls

## 3. Core Responsibilities

1. LOI Operations (Regular/Fresh)
- review submitted LOI records for own program
- approve/reject with clear reason
- ensure section capacity and policy compliance

2. Irregular Plan Operations
- review generated irregular plans
- check prerequisites, no-advance-subject policy, unit caps, and conflicts
- approve/reject with correction guidance

3. Program Enrollment Monitoring
- track pending, approved, rejected queues
- detect bottlenecks and resolve promptly

4. Teacher Coordination
- monitor grade posting timeliness for own program
- follow up on delayed submissions

5. Escalation Management
- escalate exceptional cases to Super Admin
- provide complete context and recommendation

## 4. LOI Review Workflow (Program Scope)

1. Open LOI queue filtered to own program.
2. Validate student standing and year-level context.
3. Check section validity and available capacity.
4. Confirm publication gate for final enrollment processing.
5. Decide:
- approve
- reject with reason
6. System logs decision with actor and timestamp.

If policy exception is needed:
- mark for Super Admin escalation (no silent bypass).

## 5. Irregular Plan Review Workflow (Program Scope)

1. Open irregular-plan queue for own program.
2. Validate plan against:
- prerequisite satisfaction
- no-advance-subject rule
- time-conflict checks
- unit-load cap
- published offering availability
3. Decide:
- approve
- reject with detailed correction notes
4. On approve, trigger enrollment creation per subject-section pair.

## 6. Decision Standards

### 6.1 Approve When
- all validations pass
- schedule offerings are published and available
- policy constraints are satisfied

### 6.2 Reject When
- prerequisite mismatch
- advance-subject violation (irregular)
- section full or invalid
- unresolved time conflicts
- unit overload

### 6.3 Escalate When
- cross-department exception required
- conflicting policy interpretation
- institutional directive impacts decision

## 7. Program Coordinator Dashboard Must Show

1. LOI status counts (pending/approved/rejected)
2. Irregular-plan status counts
3. Section capacity alerts
4. Enrollment throughput by day
5. Teacher grade posting completion for program
6. Escalation queue to Super Admin

## 8. Access Boundaries

Allowed:
- read/write approvals in own program
- monitor own program analytics and compliance

Restricted:
- no global schedule publication
- no term activation
- no cross-program direct approvals

## 9. Audit And Compliance Requirements

Each approval action must log:
- actor_role
- actor_id
- department/program
- action_type
- target_entity
- target_id
- decision
- reason
- timestamp

For rejection actions:
- reason is mandatory
- correction guidance is recommended

## 10. Common Edge Cases

1. LOI submitted early before schedule publish
- keep in waiting/ready state until published schedule gate is satisfied

2. Section capacity changed after student submission
- revalidate at decision time

3. Irregular plan partially valid
- reject with precise subject-level guidance

4. Data discrepancy from grade import
- hold decision and request correction before approval

## 11. Program Coordinator Daily Checklist

1. Open program queues (LOI + irregular plans).
2. Process urgent pending items first.
3. Review capacity and conflict flags.
4. Issue clear approve/reject decisions.
5. Escalate exceptional cases.
6. Monitor teacher submission compliance.

## 12. Program Coordinator Success Metrics

1. Queue turnaround time
2. Rejection clarity quality (lower repeat submissions)
3. Reduced invalid enrollment attempts
4. High on-time decision rate
5. Low escalation rate for routine cases

## 13. Coordination With Other Roles

With Super Admin:
- escalate exceptions and policy conflicts
- receive governance directives

With Teachers:
- monitor grade posting compliance and class reporting

With Students:
- provide clear decision outcomes and next actions through system responses
