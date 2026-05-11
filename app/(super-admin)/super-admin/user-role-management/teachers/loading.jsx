import styles from "./loading.module.css";

const COLUMNS = ["Name", "Employee No.", "Email", "Employment", "Departments", "Login", "Status", "Actions"];

function SkeletonRow() {
  return (
    <tr>
      <td><div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 130 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 72 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cell}`} style={{ width: 160 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 78 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 52 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 68 }} /></td>
      <td><div className={`${styles.shimmer} ${styles.cellBadge}`} style={{ width: 62 }} /></td>
      <td>
        <div className={styles.actionsWrap}>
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
            <tr>{COLUMNS.map((col) => <th key={col}>{col}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
