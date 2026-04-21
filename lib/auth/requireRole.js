import { redirect } from "next/navigation";
import { getSession } from "./sessionGuard";
import { ADMIN_ROLES } from "../../config/roles";

export async function requireAdminRole(allowedRoles = ADMIN_ROLES) {
  const session = await getSession();

  if (!session) redirect("/login");
  if (!allowedRoles.includes(session.role)) redirect("/login");

  return session;
}
