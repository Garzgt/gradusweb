"use client";
import styles from "../page.module.css";
import ConflictCard from "./ConflictCard";

export default function ConflictList({
  title,
  dotClass,
  conflicts,
  resolvingIds,
  onResolve,
  onResolveAll,
  isResolvingAll,
}) {
  if (conflicts.length === 0) return null;

  return (
    <div className={styles.conflictGroup}>
      <div className={styles.conflictGroupHeader}>
        <span className={`${styles.conflictGroupDot} ${dotClass}`} />
        <span className={styles.conflictGroupTitle}>{title}</span>
        <span className={styles.conflictGroupCount}>{conflicts.length} conflict{conflicts.length !== 1 ? "s" : ""}</span>
        <button
          type="button"
          className={styles.conflictGroupResolveAll}
          onClick={onResolveAll}
          disabled={isResolvingAll}
        >
          {isResolvingAll ? "Resolving…" : "Resolve all"}
        </button>
      </div>
      {conflicts.map((c) => (
        <ConflictCard
          key={c.id}
          conflict={c}
          isResolving={resolvingIds.has(c.id)}
          onResolve={onResolve}
        />
      ))}
    </div>
  );
}
