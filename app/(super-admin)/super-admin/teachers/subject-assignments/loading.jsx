import styles from "./loading.module.css";

const COLUMNS = [
  "Teacher",
  "Employment",
  "Departments",
  "Assigned",
  "Load",
  "Actions",
];

function SkeletonRow() {
  return (
    <tr>
      {/* Teacher */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 116 }} />
        <div className={`${styles.shimmer} ${styles.cellSub}`} style={{ width: 68 }} />
      </td>

      {/* Employment */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 76 }} />
      </td>

      {/* Departments */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 52 }} />
      </td>

      {/* Assigned */}
      <td style={{ textAlign: "center" }}>
        <div className={`${styles.shimmer} ${styles.cellCount}`} />
      </td>

      {/* Load */}
      <td>
        <div className={styles.loadWrap}>
          <div className={`${styles.shimmer} ${styles.loadBar}`} />
          <div className={`${styles.shimmer} ${styles.cellSub}`} style={{ width: 60 }} />
        </div>
      </td>

      {/* Actions */}
      <td style={{ textAlign: "right" }}>
        <div className={`${styles.shimmer} ${styles.cellBtn}`} style={{ width: 72 }} />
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
          <thead>
            <tr>
              {COLUMNS.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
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
