import styles from "./PageSkeleton.module.css";

export default function PageSkeleton({ showStepper = true }) {
  return (
    <div className={styles.page}>
      {/* Page header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={`${styles.shimmer} ${styles.eyebrow}`} />
          <div className={`${styles.shimmer} ${styles.title}`} />
          <div className={`${styles.shimmer} ${styles.subtitle}`} />
          <div className={styles.metaRow}>
            <div className={`${styles.shimmer} ${styles.pill}`} />
          </div>
        </div>
      </div>

      {/* Stepper */}
      {showStepper && (
        <div className={styles.stepper}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={styles.stepItem}>
              <div className={`${styles.shimmer} ${styles.stepDot}`} />
              <div className={`${styles.shimmer} ${styles.stepLabel}`} />
              {i < 5 && <div className={styles.stepConnector} />}
            </div>
          ))}
        </div>
      )}

      {/* Body grid */}
      <div className={styles.body}>
        {/* Main card */}
        <div className={styles.mainCard}>
          <div className={styles.cardHeader}>
            <div className={`${styles.shimmer} ${styles.cardIcon}`} />
            <div className={`${styles.shimmer} ${styles.cardTitle}`} />
          </div>
          <div className={styles.cardRows}>
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className={styles.cardRow}>
                <div className={`${styles.shimmer} ${styles.rowDot}`} />
                <div className={`${styles.shimmer} ${styles.rowText}`} />
                <div className={`${styles.shimmer} ${styles.rowBadge}`} />
              </div>
            ))}
          </div>
        </div>

        {/* Side stack */}
        <div className={styles.side}>
          {/* Term info card */}
          <div className={styles.sideCard}>
            <div className={styles.cardHeader}>
              <div className={`${styles.shimmer} ${styles.cardIcon}`} />
              <div className={`${styles.shimmer} ${styles.cardTitle}`} />
            </div>
            <div className={styles.sideBody}>
              <div className={styles.termRow}>
                <div className={styles.termCell}>
                  <div className={`${styles.shimmer} ${styles.termLabel}`} />
                  <div className={`${styles.shimmer} ${styles.termValue}`} />
                </div>
                <div className={styles.termCell}>
                  <div className={`${styles.shimmer} ${styles.termLabel}`} />
                  <div className={`${styles.shimmer} ${styles.termValue}`} />
                </div>
              </div>
              <div className={styles.termRow}>
                <div className={styles.termCell}>
                  <div className={`${styles.shimmer} ${styles.termLabel}`} />
                  <div className={`${styles.shimmer} ${styles.termValue}`} />
                </div>
                <div className={styles.termCell}>
                  <div className={`${styles.shimmer} ${styles.termLabel}`} />
                  <div className={`${styles.shimmer} ${styles.termValue}`} />
                </div>
              </div>
            </div>
          </div>

          {/* Stats card */}
          <div className={styles.sideCard}>
            <div className={styles.cardHeader}>
              <div className={`${styles.shimmer} ${styles.cardIcon}`} />
              <div className={`${styles.shimmer} ${styles.cardTitle}`} />
            </div>
            <div className={styles.statsGrid}>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className={`${styles.shimmer} ${styles.statItem}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
