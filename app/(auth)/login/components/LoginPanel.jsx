import styles from "../page.module.css";

export default function LoginPanel({ children }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.brand} aria-hidden="true">
        <span className={styles.brandGlowA} />
        <span className={styles.brandGlowB} />
        <div className={styles.brandInner}>
          <div className={styles.brandLogo}>
            <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
              <rect width="44" height="44" rx="10" fill="rgba(255,255,255,0.12)" />
              <path d="M22 8L34 36H10L22 8Z" fill="#D4A017" opacity="0.9" />
              <rect x="14" y="28" width="16" height="3" rx="1.5" fill="#fff" opacity="0.7" />
            </svg>
          </div>
          <p className={styles.brandName}>GRADUS</p>
          <p className={styles.brandTagline}>Academic Governance System</p>
          <div className={styles.brandDivider} />
          <ul className={styles.brandFeatures} aria-label="Portal highlights">
            <li>Role-based admin access</li>
            <li>Secure session management</li>
            <li>Department-scoped operations</li>
          </ul>
        </div>
        <p className={styles.brandFooter}>Admin Access Portal</p>
      </aside>

      <section className={styles.formPane}>
        <div className={styles.formHeader}>
          <h1 className={styles.formTitle}>Admin Sign In</h1>
          <p className={styles.formSubtitle}>Sign in to your GRADUS admin account</p>
        </div>
        {children}
      </section>
    </div>
  );
}
