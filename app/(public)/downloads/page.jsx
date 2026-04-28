import Link from "next/link";
import styles from "./page.module.css";

export default function Page() {
  return (
    <main className={styles.maintenancePage}>
      <section aria-labelledby="downloads-maintenance-title" className={styles.maintenanceHero}>
        <p className={styles.maintenanceKicker}>GRADUS Platform Releases</p>
        <h1 id="downloads-maintenance-title">Desktop and Mobile downloads are under construction.</h1>
        <p>
          We are preparing installer packages, release notes, and verification files.
          Download channels will appear here once final QA and deployment checks are complete.
        </p>

        <div className={styles.heroActions}>
          <Link href="/" className={styles.heroActionPrimary}>
            Back to Landing
          </Link>
          <Link href="/login" className={styles.heroActionSecondary}>
            Open Web System Status
          </Link>
        </div>
      </section>

      <section aria-label="Platform release status" className={styles.platformGrid}>
        <article className={styles.platformCard} id="web">
          <small>Web Access</small>
          <h2>Open Web System</h2>
          <p>Authentication flow and role redirects are being finalized.</p>
          <span>Current status: Under Construction</span>
        </article>

        <article className={styles.platformCard} id="desktop">
          <small>Desktop App</small>
          <h2>Windows Installer</h2>
          <p>Installer packaging, signing, and updater checks are in progress.</p>
          <span>Current status: Under Construction</span>
        </article>

        <article className={styles.platformCard} id="mobile">
          <small>Mobile App</small>
          <h2>Android Release</h2>
          <p>Beta bundle validation and device compatibility testing are ongoing.</p>
          <span>Current status: Under Construction</span>
        </article>
      </section>

      <p className={styles.maintenanceFootnote}>
        Planned release order: Web portal first, then Desktop app, followed by Mobile distribution.
      </p>
    </main>
  );
}
