"use client";
import { useState } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import PublicationHistoryList from "./PublicationHistoryList";
import RollbackDialog from "./RollbackDialog";
import { rollbackSchedule } from "../actions/historyActions";

const STEPS = [
  { label: "Setup",     num: 1, state: "done" },
  { label: "Generate",  num: 2, state: "done" },
  { label: "Manage",    num: 3, state: "done" },
  { label: "Conflicts", num: 4, state: "done" },
  { label: "Publish",   num: 5, state: "done" },
  { label: "Gen. History", num: 6, state: "active" },
];

function Stepper() {
  return (
    <div className={styles.stepper}>
      {STEPS.map((step, i) => (
        <div key={step.num} className={styles.stepItem}>
          <div className={styles.stepContent}>
            <div className={`${styles.stepDot} ${
              step.state === "done"   ? styles.stepDotDone :
              step.state === "active" ? styles.stepDotActive :
                                        styles.stepDotPending
            }`}>
              {step.state === "done" ? "✓" : step.num}
            </div>
            <span className={`${styles.stepLabel} ${
              step.state === "done"   ? styles.stepLabelDone :
              step.state === "active" ? styles.stepLabelActive :
                                        styles.stepLabelPending
            }`}>
              {step.label}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`${styles.stepConnector} ${step.state === "done" ? styles.stepConnectorDone : ""}`} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function HistoryPanel({ activeTerm, generationLogs, isLocked: initialLocked }) {
  const [isLocked,      setIsLocked]      = useState(initialLocked);
  const [isDialogOpen,  setIsDialogOpen]  = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);

  function handleRollback() {
    if (!activeTerm?.id) return;
    setIsRollingBack(true);
    rollbackSchedule(activeTerm.id)
      .then(() => {
        setIsLocked(false);
        setIsDialogOpen(false);
        setIsRollingBack(false);
      })
      .catch(() => {
        setIsRollingBack(false);
        setIsDialogOpen(false);
      });
  }

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Generation History</h1>
          <p className={styles.pageSubtitle}>
            Review past generation runs and manage the published schedule.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                {activeTerm.school_year} · Sem {activeTerm.semester}
              </span>
            ) : (
              <span className={styles.metaPill}>No active term</span>
            )}
            {activeTerm && (
              <span className={`${styles.metaPill} ${isLocked ? styles.metaPillLocked : styles.metaPillUnlocked}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  {isLocked
                    ? <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>
                    : <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></>}
                </svg>
                {isLocked ? "Published & Locked" : "Unlocked — not published"}
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link href="/super-admin/scheduling/publish" className={styles.btnHeaderBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
            Back to Publish
          </Link>
        </div>
      </div>

      {/* Stepper */}
      <Stepper />

      {/* No term */}
      {!activeTerm ? (
        <div className={styles.emptyCard}>
          <div className={styles.emptyIconWrap}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </div>
          <p className={styles.emptyTitle}>No active term</p>
          <p className={styles.emptySub}>Set up an academic term to start scheduling.</p>
        </div>
      ) : (
        <>
          {/* Lock / rollback status card */}
          <div className={`${styles.rollbackCard} ${isLocked ? styles.rollbackCardLocked : ""}`}>
            <div className={styles.rollbackCardInfo}>
              <span className={styles.rollbackCardTitle}>
                {isLocked ? "Schedule is published and locked" : "Schedule is unlocked"}
              </span>
              <span className={styles.rollbackCardSub}>
                {isLocked
                  ? "Unlock the schedule if you need to make changes and re-publish."
                  : "Generate or edit the schedule, then publish when ready."}
              </span>
            </div>
            {isLocked ? (
              <button type="button" className={styles.btnRollback} onClick={() => setIsDialogOpen(true)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                </svg>
                Unlock Schedule
              </button>
            ) : (
              <Link href="/super-admin/scheduling/generate" className={styles.btnFooterGenerate}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polygon points="5 3 19 12 5 21 5 3"/>
                </svg>
                Go to Generate
              </Link>
            )}
          </div>

          {/* Generation log list */}
          <PublicationHistoryList logs={generationLogs} termId={activeTerm?.id} />
        </>
      )}

      {/* Footer */}
      <div className={styles.pageFooter}>
        <Link href="/super-admin/scheduling/publish" className={styles.btnFooterBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
          Back to Publish
        </Link>
      </div>

      {/* Rollback dialog */}
      {isDialogOpen && (
        <RollbackDialog
          activeTerm={activeTerm}
          isRollingBack={isRollingBack}
          onConfirm={handleRollback}
          onCancel={() => !isRollingBack && setIsDialogOpen(false)}
        />
      )}

    </div>
  );
}
