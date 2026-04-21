import ForgotPasswordForm from "./components/ForgotPasswordForm";
import styles from "./page.module.css";

export const metadata = {
  title: "Forgot Password — GRADUS Admin",
  description: "Request a password reset link for your GRADUS admin account.",
};

export default function ForgotPasswordPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <a href="/login" className={styles.brandMark} aria-label="GRADUS Admin Portal">
            GRADUS
          </a>
          <h1 className={styles.cardTitle}>Reset your password</h1>
          <p className={styles.cardSubtitle}>
            Enter your school email and we will send you a reset link.
          </p>
        </div>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
