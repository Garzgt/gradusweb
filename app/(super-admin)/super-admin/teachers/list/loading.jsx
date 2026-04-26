import styles from "./loading.module.css";

const COLUMNS = [
  "Name",
  "Employee No.",
  "Employment",
  "Max Days",
  "Max Units",
  "Departments",
  "Status",
  "Actions",
];

function SkeletonRow() {
  return (
    <tr>
      {/* Name */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 120 }} />
      </td>

      {/* Employee No. */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 72 }} />
      </td>

      {/* Employment */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 78 }} />
      </td>

      {/* Max Days */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 24 }} />
      </td>

      {/* Max Units */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 24 }} />
      </td>

      {/* Departments */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 80 }} />
      </td>

      {/* Status */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellRound}`} style={{ width: 62 }} />
      </td>

      {/* Actions */}
      <td>
        <div className={styles.actionsWrap}>
          <div className={`${styles.shimmer} ${styles.cellSquare}`} />
          <div className={`${styles.shimmer} ${styles.cellSquare}`} />
          <div className={`${styles.shimmer} ${styles.cellSquare}`} />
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
