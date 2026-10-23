import styles from "./loading.module.css";

function SkeletonRow() {
  return (
    <tr>
      <td><div className={`${styles.shimmer} ${styles.cellLine}`} style={{ width: "65%" }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 36 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 70 }} /></td>
      <td>
        <div className={styles.rowActions}>
          <div className={`${styles.shimmer} ${styles.actionBtn}`} />
          <div className={`${styles.shimmer} ${styles.actionBtn}`} />
        </div>
      </td>
    </tr>
  );
}

export default function Loading() {
  return (
    <div className={styles.page}>
      <div className={`${styles.shimmer} ${styles.headerCard}`} />
      <div className={`${styles.shimmer} ${styles.filterCard}`} />

      <div className={styles.tableCard}>
        <table className={styles.table}>
          <tbody>
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
