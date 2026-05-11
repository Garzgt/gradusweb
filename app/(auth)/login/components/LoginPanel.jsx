import Image from "next/image";
import styles from "../page.module.css";

export default function LoginPanel({ children }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.brand} aria-hidden="true">
        <div className={styles.brandInner}>
          <Image
            src="/images/gradus-logo-new.png"
            width={180}
            height={180}
            alt="GRADUS logo"
            className={styles.brandLogoImage}
            priority
          />
          <p className={styles.brandName}>GRADUS</p>
          <p className={styles.brandTagline}>Academic Platform</p>
        </div>
      </aside>

      <section className={styles.formPane}>
        <div className={styles.formHeader}>
          <h1 className={styles.formTitle}>Admin Sign In</h1>
          <p className={styles.formSubtitle}>Sign in to your GRADUS super admin account</p>
        </div>
        {children}
      </section>
    </div>
  );
}
