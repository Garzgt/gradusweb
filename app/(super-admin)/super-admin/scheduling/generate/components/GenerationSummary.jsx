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

function formatSeverity(severity) {
  const value = Number(severity || 4);
  if (value <= 1) return `S${value} Critical`;
  if (value === 2) return 'S2 High';
  if (value === 3) return 'S3 Medium';
  return `S${value} Low`;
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
  const generationNotes = summary.generation_notes ?? null;
  const strategyMeta = generationNotes?.strategy ?? null;
  const scopedRebalance = strategyMeta?.scoped_rebalance ?? null;
  const unscheduledNotes = generationNotes?.unscheduled ?? null;
  const conflictNotes = generationNotes?.conflicts ?? null;
  const recommendations = Array.isArray(generationNotes?.recommendations)
    ? generationNotes.recommendations
    : [];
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
        <>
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

        <div className={styles.notesWrap}>
          <div className={styles.notesHeader}>
            <p className={styles.notesTitle}>Generation Notes</p>
            <p className={styles.notesSub}>
              Full run diagnostics for unscheduled subjects, conflicts, and recommended adjustments.
            </p>
          </div>

          {strategyMeta?.enabled ? (
            <div className={styles.notesStrategyBar}>
              <p className={styles.notesStrategyText}>
                Strategy search tried {strategyMeta.attempts_considered} attempt(s); selected:
                {' '}
                <strong>{strategyMeta.selected?.label ?? strategyMeta.selected?.id ?? "Best Attempt"}</strong>
              </p>
              <p className={styles.notesStrategyMeta}>
                Unscheduled: {strategyMeta.selected?.unscheduled_count ?? 0} ·
                {' '}
                Projected conflict delta: {strategyMeta.selected?.projected_conflicts_delta ?? 0}
              </p>
              {scopedRebalance?.applied ? (
                <p className={styles.notesStrategyMeta}>
                  Scoped rebalance applied:
                  {' '}
                  {scopedRebalance.in_scope?.applied ? "in-scope order variants" : "in-scope skipped"}
                  {' '}
                  {scopedRebalance.neighbor?.applied
                    ? `+ neighbor rescue (${scopedRebalance.neighbor.rebalance_neighbors?.length ?? 0} section${(scopedRebalance.neighbor.rebalance_neighbors?.length ?? 0) === 1 ? "" : "s"})`
                    : ""}
                </p>
              ) : scopedRebalance?.attempted ? (
                <p className={styles.notesStrategyMeta}>
                  Scoped rebalance attempted but no better scoped result was found under current constraints.
                </p>
              ) : null}
            </div>
          ) : null}

          {unscheduled > 0 ? (
            <div className={styles.notesSection}>
              <p className={styles.notesSectionTitle}>Why subjects were unscheduled</p>
              <div className={styles.notesSectionBody}>
                {unscheduledNotes?.by_reason?.length > 0 ? (
                  <div className={styles.notesReasonList}>
                    {unscheduledNotes.by_reason.map((item, idx) => (
                      <div key={`${item.reason}-${idx}`} className={styles.notesReasonItem}>
                        <span className={styles.notesReasonCount}>{item.count}x</span>
                        <div className={styles.notesReasonBody}>
                          <p className={styles.notesReasonText}>{item.reason}</p>
                          <p className={styles.notesAdjustText}>Adjust: {item.adjustment}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.notesEmpty}>No unscheduled reason details were recorded for this run.</p>
                )}

                {unscheduledNotes?.details?.length > 0 ? (
                  <div className={styles.notesDetailList}>
                    {unscheduledNotes.details.map((item, idx) => (
                      <div key={`${item.section_code}-${item.subject_code}-${idx}`} className={styles.notesDetailItem}>
                        <p className={styles.notesDetailTitle}>
                          {item.section_code} - {item.subject_code}
                          {item.subject_title ? ` (${item.subject_title})` : ""}
                        </p>
                        <p className={styles.notesDetailReason}>{item.reason}</p>
                      </div>
                    ))}
                    {unscheduledNotes.details_truncated > 0 ? (
                      <p className={styles.notesMore}>
                        +{unscheduledNotes.details_truncated} more unscheduled items not shown.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {conflicts > 0 ? (
            <div className={styles.notesSection}>
              <p className={styles.notesSectionTitle}>Conflict diagnostics</p>
              <div className={styles.notesSectionBody}>
                {conflictNotes?.by_type?.length > 0 ? (
                  <div className={styles.notesReasonList}>
                    {conflictNotes.by_type.map((item) => (
                      <div key={item.type} className={styles.notesReasonItem}>
                        <span className={styles.notesReasonCount}>{item.count}x</span>
                        <div className={styles.notesReasonBody}>
                          <p className={styles.notesReasonText}>{item.type_label}</p>
                          <p className={styles.notesAdjustText}>Adjust: {item.adjustment}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.notesEmpty}>No conflict type details were recorded for this run.</p>
                )}

                {conflictNotes?.details?.length > 0 ? (
                  <div className={styles.notesDetailList}>
                    {conflictNotes.details.map((item, idx) => (
                      <div key={`${item.type}-${idx}`} className={styles.notesDetailItem}>
                        <p className={styles.notesDetailTitle}>
                          {item.type_label} - {formatSeverity(item.severity)}
                        </p>
                        <p className={styles.notesDetailReason}>{item.description}</p>
                      </div>
                    ))}
                    {conflictNotes.details_truncated > 0 ? (
                      <p className={styles.notesMore}>
                        +{conflictNotes.details_truncated} more conflict items not shown.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {recommendations.length > 0 ? (
            <div className={styles.notesSection}>
              <p className={styles.notesSectionTitle}>What to adjust next</p>
              <div className={styles.notesSectionBody}>
                <ul className={styles.notesAdjustList}>
                  {recommendations.map((item, idx) => (
                    <li key={`${item}-${idx}`} className={styles.notesAdjustItem}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {unscheduled === 0 && conflicts === 0 ? (
            <p className={styles.notesSuccess}>No unscheduled subjects or conflicts were recorded in this generation run.</p>
          ) : null}

          {!generationNotes && (unscheduled > 0 || conflicts > 0) ? (
            <p className={styles.notesEmpty}>
              This run summary does not include detailed notes. Run generation again to capture full diagnostics.
            </p>
          ) : null}
        </div>
        </>
      )}
    </div>
  );
}
