"use client";
import styles from "../page.module.css";
import EarlyCutoffExceptionCard from "./EarlyCutoffExceptionCard";

export default function EarlyCutoffExceptionList({ exceptions, busyIds, onApprove, onReject }) {
  if (exceptions.length === 0) return null;

  return (
    <div className={styles.conflictGroup}>
      <div className={styles.conflictGroupHeader}>
        <span className={`${styles.conflictGroupDot} ${styles.conflictGroupDotMedium}`} />
        <span className={styles.conflictGroupTitle}>Scheduling Exceptions — review and approve or reject</span>
        <span className={styles.conflictGroupCount}>
          {exceptions.length} exception{exceptions.length !== 1 ? "s" : ""}
        </span>
      </div>
      {exceptions.map((entry) => (
        <EarlyCutoffExceptionCard
          key={entry.id}
          entry={entry}
          reason={entry.exceptionReason}
          isBusy={busyIds.has(entry.id)}
          onApprove={onApprove}
          onReject={onReject}
        />
      ))}
    </div>
  );
}
