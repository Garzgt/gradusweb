import { requireAdminRole } from "../../lib/auth/requireRole";
import { ROLES } from "../../config/roles";
import SuperAdminShell from "../../components/layout/SuperAdminShell";

export default async function Layout({ children }) {
  const session = await requireAdminRole([ROLES.SUPER_ADMIN]);

  return <SuperAdminShell adminEmail={session?.user?.email}>{children}</SuperAdminShell>;
}
