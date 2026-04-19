import styles from "./page.module.css";

export default function Page() {
  return (
    <main className={styles.maintenancePage}>
      <section aria-labelledby="maintenance-login-title" className={styles.maintenanceShell}>
        <span aria-hidden="true" className={`${styles.maintenanceGlow} ${styles.maintenanceGlowA}`} />
        <span aria-hidden="true" className={`${styles.maintenanceGlow} ${styles.maintenanceGlowB}`} />

        <p className={styles.maintenanceKicker}>GRADUS Access Portal</p>
        <h1 id="maintenance-login-title">Login is under construction.</h1>
        <p className={styles.maintenanceLead}>
          We are still building the secure sign-in workflow for students, teachers, and admins.
          Please check back after deployment updates.
        </p>

        <div className={styles.maintenanceBadges} aria-label="Status highlights">
          <span>Identity flow in progress</span>
          <span>Role-based dashboard routing</span>
          <span>Security hardening active</span>
        </div>

        <div className={styles.maintenanceActions}>
          <a href="/" className={styles.maintenancePrimaryAction}>Back to Landing</a>
          <a href="/downloads#desktop" className={styles.maintenanceSecondaryAction}>See Download Options</a>
        </div>

        <p className={styles.maintenanceFootnote}>Planned release: web access and role logins after final QA signoff.</p>
      </section>
    </main>
  );
}
