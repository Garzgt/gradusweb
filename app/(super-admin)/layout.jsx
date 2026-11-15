import { requireAdminRole } from "../../lib/auth/requireRole";
import { isUserOwner } from "../../lib/auth/ownerGuard";
import { getHideAccountManagementNav } from "../../lib/navigationSettings";
import { ROLES } from "../../config/roles";
import SuperAdminShell from "../../components/layout/SuperAdminShell";

export default async function Layout({ children }) {
  const session = await requireAdminRole([ROLES.SUPER_ADMIN]);
  const [isOwner, hideAccountManagementNav] = await Promise.all([
    session?.user?.id ? isUserOwner(session.user.id) : false,
    getHideAccountManagementNav(),
  ]);

  return (
    <SuperAdminShell
      adminEmail={session?.user?.email}
      isOwner={isOwner}
      hideAccountManagementNav={hideAccountManagementNav}
    >
      {children}
    </SuperAdminShell>
  );
}
