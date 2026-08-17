import styles from "./loading.module.css";

const COLUMNS = [
  "Section Code",
  "Program",
  "Term",
  "Year / Sem",
  "Capacity",
  "Blocked Days",
  "Status",
  "Actions",
];

function SkeletonRow() {
  return (
    <tr>
      {/* Section Code */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 84 }} />
      </td>

      {/* Program */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellTall}`} style={{ width: 52 }} />
      </td>

      {/* Term */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 96 }} />
      </td>

      {/* Year / Sem */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 64 }} />
        <div className={`${styles.shimmer} ${styles.cellSub}`} style={{ width: 44 }} />
      </td>

      {/* Capacity */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 52 }} />
        <div className={`${styles.shimmer} ${styles.cellSub}`} style={{ width: 64, height: 4, borderRadius: 2 }} />
      </td>

      {/* Blocked Days */}
      <td>
        <div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 60 }} />
      </td>

      {/* Status */}
      <td>
        <div className={`${styles.shimmer} ${styles.cellRound}`} style={{ width: 60 }} />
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
            {Array.from({ length: 7 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
