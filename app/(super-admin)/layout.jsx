import { requireAdminRole } from "../../lib/auth/requireRole";
import { ROLES } from "../../config/roles";

export default async function Layout({ children }) {
  await requireAdminRole([ROLES.SUPER_ADMIN]);

  return <>{children}</>;
}
