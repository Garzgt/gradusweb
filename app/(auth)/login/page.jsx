import LoginPanel from "./components/LoginPanel";
import LoginForm from "./components/LoginForm";
import styles from "./page.module.css";

export const metadata = {
  title: "Admin Sign In — GRADUS",
  description: "Sign in to the GRADUS Academic Governance admin portal.",
};

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <LoginPanel>
        <LoginForm />
      </LoginPanel>
    </main>
  );
}
