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
  if (value <= 1) return 'Critical';
  if (value === 2) return 'High';
  if (value === 3) return 'Medium';
  return 'Low';
}

const DAY_SHORT_LABEL = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };

function formatBlockedDays(blockedDays) {
  const list = Array.isArray(blockedDays) ? blockedDays : [];
  if (list.length === 0) return null;
  return list.map((d) => DAY_SHORT_LABEL[d] ?? d).join(', ');
}

// Turns the raw, template-generated `reason` string from the scheduling
// engine into one plain-English sentence for non-technical admins. Matches
// the exact 5 reason shapes produced by lib/scheduling/patternResolver.js
// without changing those templates — display-only; item.reason itself
// keeps flowing through unchanged everywhere else (e.g. into
// getUnscheduledAdjustment's own matching on the server, already run by
// the time this ever sees the string).
function humanizeUnscheduledReason(reason, subjectCode) {
  const text = String(reason || '').trim();

  if (/^nstp skipped\.?$/i.test(text)) {
    return 'NSTP is intentionally left out of automatic scheduling, so it was skipped.';
  }

  let m;
  if (/^No valid slot found for .+ \(flexible\)/i.test(text)) {
    m = text.match(/^No valid slot found for (.+) \(flexible\)/i);
    const code = subjectCode || (m && m[1].trim()) || 'This subject';
    return `No open time slot could be found for ${code}. It can run as one 3-hour block or two 1.5-hour blocks, and neither option was free.`;
  }
  if (/^No valid slot found for .+ \([a-z_]+ single_day\)/i.test(text)) {
    m = text.match(/^No valid slot found for (.+) \([a-z_]+ single_day\)/i);
    const code = subjectCode || (m && m[1].trim()) || 'This subject';
    return `No open time slot could be found for ${code}. It needs one unbroken block on a single day, and none was free.`;
  }
  if (/^No valid lec\+lab day combination found for .+ \(split_lec_lab\)/i.test(text)) {
    m = text.match(/^No valid lec\+lab day combination found for (.+) \(split_lec_lab\)/i);
    const code = subjectCode || (m && m[1].trim()) || 'This subject';
    return `No day arrangement could be found for ${code} that keeps its lecture and lab on two separate days.`;
  }
  if (/^No 5h block available for .+ \(combined_lec_lab\)/i.test(text)) {
    m = text.match(/^No 5h block available for (.+) \(combined_lec_lab\)/i);
    const code = subjectCode || (m && m[1].trim()) || 'This subject';
    return `No single 5-hour block could be found for ${code} to hold its combined lecture and lab session.`;
  }

  // Fallback for any future/unknown reason text — still plain English, never raw jargon, never blank.
  return subjectCode
    ? `${subjectCode} could not be fit into the schedule. Review its teacher assignment, required venue, and available days.`
    : 'This subject could not be fit into the schedule. Review its teacher assignment, required venue, and available days.';
}

function truncateText(value, maxLen = 120) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(maxLen - 3, 0)).trim()}...`;
}

function formatHighlightList(items, emptyLabel = '—') {
  const list = (items || []).filter(Boolean);
  if (list.length === 0) return emptyLabel;
  return list.join(' | ');
}

function pickDominantSlotCounts(diagnostics) {
  if (!diagnostics) return null;
  const candidates = [];
  if (diagnostics.slot_counts) candidates.push(diagnostics.slot_counts);
  if (diagnostics.slot_counts_3h) candidates.push(diagnostics.slot_counts_3h);
  if (diagnostics.slot_counts_1_5h) candidates.push(diagnostics.slot_counts_1_5h);
  if (diagnostics.slot_counts_lecture) candidates.push(diagnostics.slot_counts_lecture);
  if (diagnostics.slot_counts_lab) candidates.push(diagnostics.slot_counts_lab);
  if (candidates.length === 0) return null;

  return candidates.reduce((best, current) => {
    const bestScore = (best?.section_slots || 0) + (best?.teacher_slots || 0) + (best?.venue_slots || 0);
    const currentScore = (current?.section_slots || 0) + (current?.teacher_slots || 0) + (current?.venue_slots || 0);
    return currentScore > bestScore ? current : best;
  }, candidates[0]);
}

function buildBlockerSummary(details = []) {
  const summary = { section: 0, teacher: 0, venue: 0, other: 0 };

  for (const item of details) {
    const counts = pickDominantSlotCounts(item?.diagnostics);
    if (!counts) {
      summary.other += 1;
      continue;
    }

    if (Number(counts.section_slots || 0) === 0) {
      summary.section += 1;
      continue;
    }

    if (Number(counts.teacher_slots || 0) === 0) {
      summary.teacher += 1;
      continue;
    }

    if (Number(counts.venue_slots || 0) === 0) {
      summary.venue += 1;
      continue;
    }

    summary.other += 1;
  }

  const parts = [];
  if (summary.teacher > 0) parts.push(`Teacher availability (${summary.teacher})`);
  if (summary.section > 0) parts.push(`Section slots (${summary.section})`);
  if (summary.venue > 0) parts.push(`Venue availability (${summary.venue})`);
  if (summary.other > 0) parts.push(`Other (${summary.other})`);
  return parts.length > 0 ? parts.join(' | ') : null;
}

function buildProgramYearHotspots(details = [], limit = 3) {
  const map = new Map();
  for (const item of details) {
    const program = item?.program_code ? String(item.program_code) : null;
    const year = Number.isFinite(item?.year_level) ? `Yr${item.year_level}` : null;
    const sem = Number.isFinite(item?.semester) ? `Sem${item.semester}` : null;
    const parts = [program, year, sem].filter(Boolean);
    if (parts.length === 0) continue;
    const label = parts.join(' ');
    map.set(label, (map.get(label) || 0) + 1);
  }

  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, count]) => `${label} (${count})`);
}

function buildTopReasonList(unscheduledNotes, limit = 3) {
  const list = Array.isArray(unscheduledNotes?.by_reason) ? unscheduledNotes.by_reason : [];
  return list.slice(0, limit).map((item) => `${humanizeUnscheduledReason(item.reason)} (${item.count})`);
}

function buildTopConflictList(conflictNotes, limit = 3) {
  const list = Array.isArray(conflictNotes?.by_type) ? conflictNotes.by_type : [];
  return list.slice(0, limit).map((item) => `${item.type_label} (${item.count})`);
}

function buildTopAdjustments(unscheduledNotes, conflictNotes, options = {}) {
  const { limit = 3, maxLen = 110, withCounts = false } = options;
  const counts = new Map();
  const add = (adjustment, count) => {
    if (!adjustment) return;
    counts.set(adjustment, (counts.get(adjustment) || 0) + Number(count || 0));
  };

  (unscheduledNotes?.by_reason || []).forEach((item) => add(item.adjustment, item.count));
  (conflictNotes?.by_type || []).forEach((item) => add(item.adjustment, item.count));

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([adjustment, count]) => (withCounts ? `${adjustment} (${count})` : truncateText(adjustment, maxLen)));
}

function buildDiagnosisHighlights(unscheduledNotes, conflictNotes, options = {}) {
  const { limit = 3, adjustmentMaxLen = 110, includeAdjustmentCounts = false } = options;
  const details = Array.isArray(unscheduledNotes?.details) ? unscheduledNotes.details : [];
  const detailsTruncated = Number(unscheduledNotes?.details_truncated || 0);

  return {
    topReasons: buildTopReasonList(unscheduledNotes, limit),
    topConflicts: buildTopConflictList(conflictNotes, limit),
    blockerSummary: buildBlockerSummary(details),
    hotspots: buildProgramYearHotspots(details, limit),
    topAdjustments: buildTopAdjustments(unscheduledNotes, conflictNotes, {
      limit,
      maxLen: adjustmentMaxLen,
      withCounts: includeAdjustmentCounts,
    }),
    detailsCoverageNote: detailsTruncated > 0
      ? `Based on first ${details.length} item(s); +${detailsTruncated} more not shown.`
      : null,
  };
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
  // Soft, reviewable Early In/Out and Break Override exceptions — kept
  // entirely separate from `conflicts` above, never added into that count.
  const schedulingExceptions = (summary.early_cutoff_flagged_count ?? 0) + (summary.break_overlap_flagged_count ?? 0);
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
  const highlights = buildDiagnosisHighlights(unscheduledNotes, conflictNotes, {
    limit: 3,
    adjustmentMaxLen: 110,
  });
  const showHighlights = Boolean(generationNotes) && (unscheduled > 0 || conflicts > 0);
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

          {schedulingExceptions > 0 && (
            <div className={styles.summaryStat}>
              <span className={`${styles.summaryStatValue} ${styles.summaryStatValueWarn}`}>
                {schedulingExceptions}
              </span>
              <span className={styles.summaryStatLabel}>Scheduling Exceptions</span>
            </div>
          )}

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
            <div>
              <p className={styles.notesTitle}>Generation Notes</p>
              <p className={styles.notesSub}>
                Full run diagnostics for unscheduled subjects, conflicts, and recommended adjustments.
              </p>
            </div>
          </div>

          {strategyMeta?.enabled ? (
            <div className={styles.notesStrategyBar}>
              <p className={styles.notesStrategyText}>
                The system tried {strategyMeta.attempts_considered} different scheduling approach{strategyMeta.attempts_considered === 1 ? '' : 'es'} and used the one that worked best.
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

          {showHighlights ? (
            <div className={styles.notesHighlights}>
              <div className={styles.notesHighlightsHeader}>
                <p className={styles.notesHighlightsTitle}>Highlights</p>
                {highlights.detailsCoverageNote ? (
                  <p className={styles.notesHighlightsSub}>{highlights.detailsCoverageNote}</p>
                ) : null}
              </div>
              <div className={styles.notesHighlightsGrid}>
                {unscheduled > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Top unscheduled reasons</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.topReasons)}</p>
                  </div>
                ) : null}
                {unscheduled > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Primary blockers</p>
                    <p className={styles.notesHighlightValue}>{highlights.blockerSummary || '—'}</p>
                  </div>
                ) : null}
                {unscheduled > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Most affected program/year</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.hotspots)}</p>
                  </div>
                ) : null}
                {conflicts > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Top conflict types</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.topConflicts)}</p>
                  </div>
                ) : null}
                {highlights.topAdjustments.length > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Top adjustments</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.topAdjustments)}</p>
                  </div>
                ) : null}
              </div>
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
                          <p className={styles.notesReasonText}>{humanizeUnscheduledReason(item.reason)}</p>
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
                    {unscheduledNotes.details.map((item, idx) => {
                      const metaParts = [];
                      if (item.program_code) metaParts.push(item.program_code);
                      if (item.year_level != null) metaParts.push(`Yr${item.year_level}`);
                      if (item.semester != null) metaParts.push(`Sem${item.semester}`);
                      const metaText = metaParts.join(' ');

                      return (
                        <div key={`${item.section_code}-${item.subject_code}-${idx}`} className={styles.notesDetailItem}>
                          <p className={styles.notesDetailTitle}>
                            {item.section_code} - {item.subject_code}
                            {item.subject_title ? ` (${item.subject_title})` : ""}
                          </p>
                          {metaText ? <p className={styles.notesDetailMeta}>{metaText}</p> : null}
                          {formatBlockedDays(item.blocked_days) ? (
                            <p className={styles.notesDetailMeta}>
                              Section blocked days: {formatBlockedDays(item.blocked_days)}
                            </p>
                          ) : null}
                          <p className={styles.notesDetailReason}>{humanizeUnscheduledReason(item.reason, item.subject_code)}</p>
                          {item.adjustment ? (
                            <p className={styles.notesDetailAdjust}>Adjust: {item.adjustment}</p>
                          ) : null}
                        </div>
                      );
                    })}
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
                        {item.adjustment ? (
                          <p className={styles.notesDetailAdjust}>Adjust: {item.adjustment}</p>
                        ) : null}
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
