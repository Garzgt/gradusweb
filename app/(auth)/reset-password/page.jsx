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
        <div className={styles.cardHeader}>
          <a href="/login" className={styles.brandMark} aria-label="GRADUS Admin Portal">
            GRADUS
          </a>
          <h1 className={styles.cardTitle}>Set new password</h1>
          <p className={styles.cardSubtitle}>
            Choose a strong new password for your admin account.
          </p>
        </div>
        <Suspense fallback={<p className={styles.cardSubtitle}>Loading…</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
