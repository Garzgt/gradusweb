# Super Admin Removal Plan (Phase 1)

## Why
The updated flow removes LOI and irregular plan oversight from Gradus. Enrollment approvals and classlist creation are no longer managed inside the Super Admin dashboard. Teachers import classlists via Excel, and official lists are sourced outside the app.

## Remove from navigation
- Remove the Enrollment Oversight group and its children (LOI Monitoring, Irregular Plan Monitoring, Escalations and Overrides, Capacity Watch) in [config/navigation.js](config/navigation.js).

## Remove from the Super Admin dashboard
- Quick action for LOI review in [app/(super-admin)/super-admin/dashboard/components/QuickActions.jsx](app/(super-admin)/super-admin/dashboard/components/QuickActions.jsx).
- "Pending LOIs" KPI card in [app/(super-admin)/super-admin/dashboard/components/GlobalKpiCards.jsx](app/(super-admin)/super-admin/dashboard/components/GlobalKpiCards.jsx).
- "LOI backlog" and "Irregular plan queue" checks in [app/(super-admin)/super-admin/dashboard/components/IssueRadar.jsx](app/(super-admin)/super-admin/dashboard/components/IssueRadar.jsx).
- LOI and irregular plan queries and payload fields in [app/(super-admin)/super-admin/dashboard/services/superAdminDashboardService.js](app/(super-admin)/super-admin/dashboard/services/superAdminDashboardService.js).

## Remove Enrollment Oversight UI routes
- [app/(super-admin)/super-admin/enrollment-oversight/page.jsx](app/(super-admin)/super-admin/enrollment-oversight/page.jsx)
- [app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/page.jsx](app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/page.jsx)
- [app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/page.jsx](app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/page.jsx)
- [app/(super-admin)/super-admin/enrollment-oversight/escalations/page.jsx](app/(super-admin)/super-admin/enrollment-oversight/escalations/page.jsx)
- [app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/page.module.css](app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/page.module.css)
- [app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/page.module.css](app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/page.module.css)
- [app/(super-admin)/super-admin/enrollment-oversight/escalations/page.module.css](app/(super-admin)/super-admin/enrollment-oversight/escalations/page.module.css)
- [app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/services/loiMonitoringService.js](app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/services/loiMonitoringService.js)
- [app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/services/irregularMonitoringService.js](app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/services/irregularMonitoringService.js)
- [app/(super-admin)/super-admin/enrollment-oversight/escalations/services/escalationService.js](app/(super-admin)/super-admin/enrollment-oversight/escalations/services/escalationService.js)
- [app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/components/GlobalLoiQueue.jsx](app/(super-admin)/super-admin/enrollment-oversight/loi-monitoring/components/GlobalLoiQueue.jsx)
- [app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/components/GlobalIrregularQueue.jsx](app/(super-admin)/super-admin/enrollment-oversight/irregular-monitoring/components/GlobalIrregularQueue.jsx)
- [app/(super-admin)/super-admin/enrollment-oversight/escalations/components/EscalationReviewPanel.jsx](app/(super-admin)/super-admin/enrollment-oversight/escalations/components/EscalationReviewPanel.jsx)

## Remove Enrollment Oversight API routes
- [app/api/super-admin/enrollment-oversight/loi-monitoring/route.js](app/api/super-admin/enrollment-oversight/loi-monitoring/route.js)
- [app/api/super-admin/enrollment-oversight/irregular-monitoring/route.js](app/api/super-admin/enrollment-oversight/irregular-monitoring/route.js)
- [app/api/super-admin/enrollment-oversight/escalations/route.js](app/api/super-admin/enrollment-oversight/escalations/route.js)

## Optional cleanup
- If nothing else depends on LOI or irregular plan data, deprecate related tables and policies outside the UI layer.
