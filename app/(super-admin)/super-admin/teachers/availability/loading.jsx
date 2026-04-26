import styles from "./loading.module.css";

const DAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const COLUMNS = ["Teacher", "Department", ...DAY_HEADERS, "Coverage", "Actions"];

function SkeletonRow() {
  return (
    <tr>
      {/* Teacher */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 110 }} />
        <div className={`${styles.shimmer} ${styles.cellSub}`} style={{ width: 70 }} />
      </td>

      {/* Department */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 52 }} />
      </td>

      {/* Mon – Sat */}
      {DAY_HEADERS.map((d) => (
        <td key={d} className={styles.tdCenter}>
          <div className={`${styles.shimmer} ${styles.cellDot}`} />
        </td>
      ))}

      {/* Coverage */}
      <td className={styles.tdCenter}>
        <div
          className={`${styles.shimmer} ${styles.cellRound}`}
          style={{ width: 44, margin: "0 auto" }}
        />
      </td>

      {/* Actions */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellBtn}`} style={{ width: 68 }} />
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
              {COLUMNS.map((col, i) => (
                <th
                  key={col}
                  className={i >= 2 && i <= 7 ? styles.thCenter : undefined}
                >
                  {col}
                </th>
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
