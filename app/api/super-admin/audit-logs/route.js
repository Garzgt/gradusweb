import { NextResponse } from "next/server";
import { getAuditLogs } from "../../../(super-admin)/super-admin/audit-logs/services/auditLogService";

// No requireAdminRole/getSession check here — same gap noted across every
// other /api/super-admin/* route in this app (proxy.js's matcher only
// covers /super-admin/:path* PAGE routes, not the API tree), not something
// unique to this file. Unlike the admins route, this one is intentionally
// NOT owner-gated even if that gap is ever closed — audit logs exist for
// team-wide accountability, viewable by any super admin, not another
// account-management permission.
export async function GET() {
  const result = await getAuditLogs();
  return NextResponse.json(result);
}
