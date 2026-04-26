import styles from "./loading.module.css";

const TITLE_WIDTHS  = [190, 220, 165, 205, 175, 215, 185];
const SUBTTL_WIDTHS = [145, 165, 130, 158, 140, 160, 135];

function SkeletonCard({ index }) {
  return (
    <div className={styles.subjectCard}>
      <div className={styles.cardMain}>
        {/* Code badge + title + status */}
        <div className={styles.cardTopRow}>
          <div className={styles.cardTitleGroup}>
            <div className={`${styles.shimmer} ${styles.codeBadge}`} />
            <div
              className={`${styles.shimmer} ${styles.titleLine}`}
              style={{ width: TITLE_WIDTHS[index % TITLE_WIDTHS.length] }}
            />
          </div>
          <div className={`${styles.shimmer} ${styles.statusBadge}`} />
        </div>

        {/* Program · version subtitle */}
        <div
          className={`${styles.shimmer} ${styles.subtitleLine}`}
          style={{ width: SUBTTL_WIDTHS[index % SUBTTL_WIDTHS.length] }}
        />

        {/* Chip row: Year/Sem · Units · Delivery · Venue */}
        <div className={styles.chipRow}>
          <div className={`${styles.shimmer} ${styles.chip}`} style={{ width: 114 }} />
          <div className={`${styles.shimmer} ${styles.chip}`} style={{ width: 92 }} />
          <div className={`${styles.shimmer} ${styles.chip}`} style={{ width: 84 }} />
          <div className={`${styles.shimmer} ${styles.chip}`} style={{ width: 104 }} />
        </div>
      </div>

      {/* Action rail: edit + delete */}
      <div className={styles.actionRail}>
        <div className={`${styles.shimmer} ${styles.iconBtn}`} />
        <div className={`${styles.shimmer} ${styles.iconBtn}`} />
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className={styles.page}>
      <div className={`${styles.shimmer} ${styles.headerCard}`} />
      <div className={`${styles.shimmer} ${styles.filterCard}`} />

      <div className={styles.subjectGrid}>
        {Array.from({ length: 7 }).map((_, i) => (
          <SkeletonCard key={i} index={i} />
        ))}
      </div>

      <div className={`${styles.shimmer} ${styles.paginationCard}`} />
    </div>
  );
}
