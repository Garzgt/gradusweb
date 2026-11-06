"use client";
import { useState } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import PublishSummary from "./PublishSummary";
import PublishConfirmDialog from "./PublishConfirmDialog";
import { publishSchedule } from "../actions/publishActions";

const STEPS = [
  { label: "Setup",     num: 1, state: "done" },
  { label: "Generate",  num: 2, state: "done" },
  { label: "Manage",    num: 3, state: "done" },
  { label: "Conflicts", num: 4, state: "done" },
  { label: "Publish",   num: 5, state: "active" },
  { label: "Gen. History", num: 6, state: "pending" },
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

export default function PublishPanel({ activeTerm, stats, alreadyPublished: initiallyPublished, isStale: initiallyStale }) {
  const [isDialogOpen,  setIsDialogOpen]  = useState(false);
  const [isPublishing,  setIsPublishing]  = useState(false);
  const [published,     setPublished]     = useState(initiallyPublished);
  const [stale,         setStale]         = useState(initiallyStale);

  const canPublish = !!activeTerm && !!stats && stats.entryCount > 0 && stats.hardConflictCount === 0;
  const isRepublish = published && stale;

  function handlePublishClick() {
    setIsDialogOpen(true);
  }

  function handleConfirm() {
    if (!activeTerm?.id) return;
    setIsPublishing(true);
    publishSchedule(activeTerm.id, stats.entryCount)
      .then(() => {
        setPublished(true);
        setStale(false);
        setIsDialogOpen(false);
        setIsPublishing(false);
      })
      .catch(() => {
        setIsPublishing(false);
        setIsDialogOpen(false);
      });
  }

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Publish Schedule</h1>
          <p className={styles.pageSubtitle}>
            Review the pre-publish checklist, then publish to make the timetable visible.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                {activeTerm.school_year} · {activeTerm.is_summer ? "Summer Term" : `Sem ${activeTerm.semester}`}
              </span>
            ) : (
              <span className={styles.metaPill}>No active term</span>
            )}
            {published && (
              <span className={`${styles.metaPill} ${styles.metaPillLocked}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                Published
              </span>
            )}
            {isRepublish && (
              <span className={`${styles.metaPill} ${styles.metaPillStale}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                Changes pending
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link href="/super-admin/scheduling/conflicts" className={styles.btnHeaderBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
            Back to Conflicts
          </Link>
        </div>
      </div>

      {/* Stepper */}
      <Stepper />

      {/* Main content */}
      {!activeTerm ? (
        <div className={styles.emptyCard}>
          <div className={styles.emptyIconWrap}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </div>
          <p className={styles.emptyTitle}>No active term</p>
          <p className={styles.emptySub}>Set up an academic term before publishing a schedule.</p>
        </div>
      ) : published && !stale ? (
        <div className={styles.successCard}>
          <div className={styles.successIconWrap}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <p className={styles.successTitle}>Schedule Published!</p>
          <p className={styles.successSub}>
            The timetable for {activeTerm.school_year} · {activeTerm.is_summer ? "Summer Term" : `Sem ${activeTerm.semester}`} is now live.
          </p>
          <Link href="/super-admin/scheduling/history" className={styles.btnSuccessNext}>
            View in History
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
          </Link>
        </div>
      ) : (
        <>
          <PublishSummary stats={stats} />

          <div className={styles.publishAction}>
            <div className={styles.publishActionText}>
              <span className={styles.publishActionTitle}>
                {canPublish
                  ? isRepublish ? "Changes ready to republish" : "Ready to publish"
                  : `Not ready to ${isRepublish ? "republish" : "publish"}`}
              </span>
              <span className={styles.publishActionSub}>
                {canPublish
                  ? isRepublish
                    ? "The schedule changed since it was last published. Click to republish and notify students."
                    : "All checks passed. Click to publish the schedule."
                  : stats?.entryCount === 0
                    ? "Generate the schedule first before publishing."
                    : `Resolve ${stats?.hardConflictCount} hard conflict${stats?.hardConflictCount !== 1 ? "s" : ""} before ${isRepublish ? "republishing" : "publishing"}.`}
              </span>
            </div>
            {canPublish ? (
              <button type="button" className={styles.btnPublish} onClick={handlePublishClick}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="22 2 11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
                {isRepublish ? "Republish Schedule" : "Publish Schedule"}
              </button>
            ) : (
              <span className={styles.btnPublishBlocked}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                {isRepublish ? "Republish Schedule" : "Publish Schedule"}
              </span>
            )}
          </div>
        </>
      )}

      {/* Footer */}
      <div className={styles.pageFooter}>
        <Link href="/super-admin/scheduling/conflicts" className={styles.btnFooterBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
          Back to Conflicts
        </Link>
      </div>

      {/* Confirm dialog */}
      {isDialogOpen && (
        <PublishConfirmDialog
          activeTerm={activeTerm}
          isPublishing={isPublishing}
          isRepublish={isRepublish}
          onConfirm={handleConfirm}
          onCancel={() => !isPublishing && setIsDialogOpen(false)}
        />
      )}

    </div>
  );
}
