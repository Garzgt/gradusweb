import LoginPanel from "./components/LoginPanel";
import LoginForm from "./components/LoginForm";
import styles from "./page.module.css";
import { redirect } from "next/navigation";
import { getSession } from "../../../lib/auth/sessionGuard";
import { ROLE_REDIRECTS } from "../../../config/roles";

export const metadata = {
  title: "Admin Sign In — GRADUS",
  description: "Sign in to the GRADUS Academic Governance admin portal.",
};

export default async function LoginPage() {
  const session = await getSession();
  const roleRedirect = session?.role ? ROLE_REDIRECTS[session.role] : null;

  if (roleRedirect) {
    redirect(roleRedirect);
  }

  return (
    <main className={styles.page}>
      <LoginPanel>
        <LoginForm />
      </LoginPanel>
    </main>
  );
}
