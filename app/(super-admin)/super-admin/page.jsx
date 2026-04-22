import { redirect } from "next/navigation";
import { SUPER_ADMIN_HOME } from "../../../config/navigation";

export default function SuperAdminIndexPage() {
  redirect(SUPER_ADMIN_HOME);
}
