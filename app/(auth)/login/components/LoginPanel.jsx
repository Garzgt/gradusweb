import Image from "next/image";
import styles from "../page.module.css";

export default function LoginPanel({ children }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.brand} aria-hidden="true">
        <span className={styles.brandGlowA} />
        <span className={styles.brandGlowB} />
        <div className={styles.brandInner}>
          <p className={styles.brandEyebrow}>Campus Operations Portal</p>
          <div className={styles.brandLogo}>
            <Image
              src="/images/gradus-logo-new.png"
              width={208}
              height={208}
              alt="GRADUS logo"
              className={styles.brandLogoImage}
              priority
            />
          </div>
          <p className={styles.brandName}>GRADUS</p>
          <p className={styles.brandTagline}>Academic Governance System</p>
          <p className={styles.brandLead}>
            One secure workspace for policy-aligned enrollment, scheduling, and grade operations.
          </p>
          <div className={styles.brandDivider} />
          <ul className={styles.brandFeatures} aria-label="Portal highlights">
            <li>Role-based admin access</li>
            <li>Secure session management</li>
            <li>Department-scoped operations</li>
          </ul>
          <div className={styles.brandChipRow}>
            <span className={styles.brandChip}>PSU-ready workflows</span>
            <span className={styles.brandChip}>Role-safe access</span>
          </div>
          <div className={styles.brandMetaGrid}>
            <article className={styles.brandMetaCard}>
              <p className={styles.brandMetaTitle}>Deterministic</p>
              <p className={styles.brandMetaCopy}>Rule-based governance logic</p>
            </article>
            <article className={styles.brandMetaCard}>
              <p className={styles.brandMetaTitle}>Audit-friendly</p>
              <p className={styles.brandMetaCopy}>Traceable admin actions</p>
            </article>
          </div>
        </div>
        <p className={styles.brandFooter}>Admin Access Portal</p>
      </aside>

      <section className={styles.formPane}>
        <div className={styles.formHeader}>
          <h1 className={styles.formTitle}>Admin Sign In</h1>
          <p className={styles.formSubtitle}>Sign in to your GRADUS admin account</p>
          <div className={styles.formTrustRow} aria-label="Security highlights">
            <span className={styles.formTrustPill}>Protected login</span>
            <span className={styles.formTrustPill}>Campus-approved access</span>
          </div>
        </div>
        {children}
      </section>
    </div>
  );
}
