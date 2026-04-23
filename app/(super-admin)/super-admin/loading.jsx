import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.page}>
      {/* Banner skeleton */}
      <div className={`${styles.shimmer} ${styles.banner}`} />

      {/* KPI cards skeleton */}
      <div className={styles.kpiGrid}>
        <div className={`${styles.shimmer} ${styles.kpiCard}`} />
        <div className={`${styles.shimmer} ${styles.kpiCard}`} />
        <div className={`${styles.shimmer} ${styles.kpiCard}`} />
        <div className={`${styles.shimmer} ${styles.kpiCard}`} />
      </div>

      {/* Lower grid skeleton */}
      <div className={styles.lowerGrid}>
        <div className={`${styles.shimmer} ${styles.panel}`} />
        <div className={`${styles.shimmer} ${styles.panel}`} />
      </div>
    </div>
  );
}
