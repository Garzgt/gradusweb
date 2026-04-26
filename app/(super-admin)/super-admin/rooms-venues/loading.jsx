import styles from "./loading.module.css";

function SkeletonVenueCard() {
  return (
    <div className={styles.venueCard}>
      <div className={styles.venueCardBody}>
        <div className={`${styles.shimmer} ${styles.venueIconBox}`} />
        <div className={styles.venueInfoLines}>
          <div className={`${styles.shimmer} ${styles.cellLine}`} style={{ width: "70%" }} />
          <div className={`${styles.shimmer} ${styles.cellLineSm}`} style={{ width: "50%" }} />
          <div className={`${styles.shimmer} ${styles.cellLineSm}`} style={{ width: "38%" }} />
        </div>
      </div>
      <div className={styles.venueCardFooter}>
        <div className={`${styles.shimmer} ${styles.footerBadge}`} />
        <div className={styles.footerActions}>
          <div className={`${styles.shimmer} ${styles.footerBtn}`} />
          <div className={`${styles.shimmer} ${styles.footerBtn}`} />
          <div className={`${styles.shimmer} ${styles.footerBtn}`} />
        </div>
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className={styles.page}>
      <div className={`${styles.shimmer} ${styles.headerCard}`} />
      <div className={`${styles.shimmer} ${styles.filterCard}`} />

      <div className={styles.venueGrid}>
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonVenueCard key={i} />
        ))}
      </div>
    </div>
  );
}
