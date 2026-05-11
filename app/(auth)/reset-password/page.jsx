import { Suspense } from "react";
import ResetPasswordForm from "./components/ResetPasswordForm";
import styles from "./page.module.css";

export const metadata = {
  title: "Reset Password — GRADUS Admin",
  description: "Set a new password for your GRADUS admin account.",
};

export default function ResetPasswordPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Suspense fallback={<p className={styles.cardSubtitle}>Loading…</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
