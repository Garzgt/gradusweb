"use client";
import styles from "../page.module.css";

function IconCheck() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconX() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export default function GenerationSummary({ job }) {
  const { status, summary = {}, started_at, finished_at } = job;
  const isFailed = status === "failed";

  const durationMs = summary.duration_ms ?? (
    started_at && finished_at
      ? new Date(finished_at) - new Date(started_at)
      : null
  );
  const durationStr = durationMs != null
    ? durationMs >= 60000
      ? `${(durationMs / 60000).toFixed(1)}m`
      : `${(durationMs / 1000).toFixed(1)}s`
    : "—";

  const scheduled   = summary.scheduled_count   ?? summary.entries_created ?? 0;
  const unscheduled = summary.unscheduled_count ?? 0;
  const conflicts   = summary.conflict_count    ?? summary.conflicts_found ?? 0;
  const covered     = summary.sections_covered  ?? 0;
  const total       = summary.sections_total    ?? 0;
  const noOutputLikelyNoMatchingSubjects = !isFailed && scheduled === 0 && unscheduled === 0 && covered === 0 && total > 0;

  return (
    <div className={styles.summaryWrap}>
      {/* Result banner */}
      <div className={`${styles.summaryResultBanner} ${isFailed ? styles.summaryResultBannerFailed : styles.summaryResultBannerDone}`}>
        <span className={`${styles.summaryResultIconWrap} ${isFailed ? styles.summaryResultIconWrapFailed : styles.summaryResultIconWrapDone}`}>
          {isFailed ? <IconX /> : <IconCheck />}
        </span>
        <div className={styles.summaryResultText}>
          <p className={`${styles.summaryResultTitle} ${isFailed ? styles.summaryResultTitleFailed : styles.summaryResultTitleDone}`}>
            {isFailed ? "Generation failed" : "Schedule generated successfully"}
          </p>
          <p className={styles.summaryResultSub}>
            {isFailed
              ? "See the error below for details."
              : noOutputLikelyNoMatchingSubjects
                ? "No schedulable subjects matched the selected scope. Check section curriculum, year level, and semester mappings."
                : "Review the stats below, then proceed to manage."}
          </p>
        </div>
        {!isFailed && durationMs != null && (
          <span className={styles.summaryDurationBadge}>{durationStr}</span>
        )}
      </div>

      {isFailed ? (
        <div className={styles.summaryFailedBody}>
          <div className={styles.summaryFailedMsgWrap}>
            <p className={styles.summaryFailedMsg}>
              {summary.error ?? "An unknown error occurred during generation."}
            </p>
          </div>
        </div>
      ) : (
        <div className={styles.summaryStatsGrid}>
          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${scheduled === 0 ? styles.summaryStatValueZero : styles.summaryStatValueOk}`}>
              {scheduled}
            </span>
            <span className={styles.summaryStatLabel}>Scheduled</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${unscheduled > 0 ? styles.summaryStatValueWarn : styles.summaryStatValueZero}`}>
              {unscheduled}
            </span>
            <span className={styles.summaryStatLabel}>Unscheduled</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${conflicts > 0 ? styles.summaryStatValueRed : styles.summaryStatValueZero}`}>
              {conflicts}
            </span>
            <span className={styles.summaryStatLabel}>Conflicts</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${covered > 0 ? styles.summaryStatValueOk : styles.summaryStatValueZero}`}>
              {covered}
            </span>
            <span className={styles.summaryStatLabel}>Sections Covered</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${total === 0 ? styles.summaryStatValueZero : ""}`}>
              {total}
            </span>
            <span className={styles.summaryStatLabel}>Total Sections</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${styles.summaryStatValueZero}`}>
              {durationStr}
            </span>
            <span className={styles.summaryStatLabel}>Duration</span>
          </div>
        </div>
      )}
    </div>
  );
}
