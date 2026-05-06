"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../page.module.css";
import { deleteAllGenerationLogs } from "../actions/historyActions";

const SCOPE_LABELS = {
  whole_term:        "Full Term",
  program:           "By Program",
  single_section:    "Single Section",
  multiple_sections: "Multi-Section",
  year_level:        "Year Level",
};

const MODE_LABELS = {
  full_regeneration:    "Full Regeneration",
  generate_unscheduled: "Fill Gaps",
  replace_section:      "Replace Section",
};

function formatDateTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  });
}

function formatDuration(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const ms = new Date(endIso) - new Date(startIso);
  if (ms < 0) return null;
  const secs = Math.floor(ms / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem  = secs % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function StatusBadge({ status }) {
  const map = {
    pending:   { cls: styles.statusPending,   label: "Pending" },
    running:   { cls: styles.statusRunning,   label: "Running" },
    completed: { cls: styles.statusCompleted, label: "Completed" },
    cancelled: { cls: styles.statusCancelled, label: "Cancelled" },
  };
  const meta = map[status] ?? map.pending;
  return (
    <span className={`${styles.statusBadge} ${meta.cls}`}>
      {status === "running" && <span className={styles.runningDot} />}
      {meta.label}
    </span>
  );
}

function SummaryChips({ summary }) {
  if (!summary || typeof summary !== "object") return null;
  const chips = [];
  if (summary.entries_created  != null) chips.push({ label: `${summary.entries_created} entries` });
  if (summary.conflicts_found  != null) chips.push({ label: `${summary.conflicts_found} conflicts` });
  if (summary.sections_covered != null) chips.push({ label: `${summary.sections_covered} sections` });
  if (summary.error)                     chips.push({ label: summary.error });
  if (chips.length === 0) return null;
  return (
    <div className={styles.summaryChips}>
      {chips.map((c) => <span key={c.label} className={styles.summaryChip}>{c.label}</span>)}
    </div>
  );
}

export default function PublicationHistoryList({ logs, termId }) {
  const router = useRouter();
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDeleting,  setIsDeleting]  = useState(false);

  async function handleDeleteAll() {
    if (!termId) return;
    setIsDeleting(true);
    try {
      await deleteAllGenerationLogs(termId);
      router.refresh();
    } catch {
      // silently continue — UI will reflect unchanged state on next load
    } finally {
      setIsDeleting(false);
      setShowConfirm(false);
    }
  }

  if (!logs || logs.length === 0) {
    return (
      <div className={styles.emptyCard}>
        <div className={styles.emptyIconWrap}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
        </div>
        <p className={styles.emptyTitle}>No generation runs yet</p>
        <p className={styles.emptySub}>Run the schedule generator to see activity here.</p>
      </div>
    );
  }

  return (
    <>
      <div className={styles.logCard}>
        <div className={styles.logCardHeader}>
          <div className={styles.logCardHeaderLeft}>
            <span className={styles.logCardTitle}>Generation Runs</span>
            <span className={styles.logCardCount}>{logs.length} run{logs.length !== 1 ? "s" : ""}</span>
          </div>
          <button
            type="button"
            className={styles.btnDeleteAll}
            onClick={() => setShowConfirm(true)}
            disabled={isDeleting}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
            Delete All
          </button>
        </div>
        <div className={styles.logCardBody}>
          {logs.map((log) => {
            const duration = formatDuration(log.started_at, log.finished_at);
            return (
              <div key={log.id} className={styles.logRow}>
                <div className={styles.logRowLeft}>
                  <div className={styles.logRowTags}>
                    <span className={styles.scopePill}>{SCOPE_LABELS[log.scope] ?? log.scope}</span>
                    <span className={styles.modePill}>{MODE_LABELS[log.regeneration_mode] ?? log.regeneration_mode}</span>
                  </div>
                  <SummaryChips summary={log.summary} />
                  {log.notes && <p className={styles.logNotes}>{log.notes}</p>}
                </div>
                <div className={styles.logRowRight}>
                  <StatusBadge status={log.status} />
                  <span className={styles.logRowDate}>{formatDateTime(log.created_at)}</span>
                  {duration && <span className={styles.logRowDuration}>{duration}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showConfirm && (
        <div className={styles.dialogOverlay} onClick={() => !isDeleting && setShowConfirm(false)}>
          <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
            <div className={styles.dialogIcon}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6M14 11v6"/>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
            </div>
            <p className={styles.dialogTitle}>Delete all generation history?</p>
            <p className={styles.dialogBody}>
              This will permanently remove all {logs.length} generation run{logs.length !== 1 ? "s" : ""} from the history. This action cannot be undone.
            </p>
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.btnDialogCancel}
                onClick={() => setShowConfirm(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnDialogConfirm}
                onClick={handleDeleteAll}
                disabled={isDeleting}
              >
                {isDeleting && <span className={styles.dialogSpinner} />}
                {isDeleting ? "Deleting…" : "Delete All"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
