import styles from "./page.module.css";

// Next.js wraps this segment's children in a Suspense boundary using this
// file as the fallback automatically — no manual wiring needed. The TOC
// in layout.jsx/UserManualShell stays mounted throughout; only the content
// pane (where this renders) shows the skeleton while a section loads.
export default function UserManualLoading() {
  return (
    <div className={styles.skeleton} aria-hidden="true" aria-busy="true">
      <div className={styles.skeletonHero}>
        <span className={`${styles.skeletonLine} ${styles.skeletonKicker}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonLede}`} />
      </div>

      <div className={styles.skeletonBody}>
        <span className={`${styles.skeletonLine} ${styles.skeletonHeading}`} />
        <span className={`${styles.skeletonLine} ${styles.wFull}`} />
        <span className={`${styles.skeletonLine} ${styles.wFull}`} />
        <span className={`${styles.skeletonLine} ${styles.wMed}`} />

        <span className={`${styles.skeletonLine} ${styles.skeletonHeading}`} />
        <span className={styles.skeletonStepRow}>
          <span className={styles.skeletonDot} />
          <span className={`${styles.skeletonLine} ${styles.wLong}`} />
        </span>
        <span className={styles.skeletonStepRow}>
          <span className={styles.skeletonDot} />
          <span className={`${styles.skeletonLine} ${styles.wMed}`} />
        </span>
        <span className={styles.skeletonStepRow}>
          <span className={styles.skeletonDot} />
          <span className={`${styles.skeletonLine} ${styles.wLong}`} />
        </span>
      </div>
    </div>
  );
}
