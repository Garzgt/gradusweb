"use client";
import { useState } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import ConflictList from "./ConflictList";
import EarlyCutoffExceptionList from "./EarlyCutoffExceptionList";
import { resolveConflict, resolveAllByGroup, approveSchedulingException, rejectSchedulingException } from "../actions/conflictActions";

const STEPS = [
  { label: "Setup",     num: 1, state: "done" },
  { label: "Generate",  num: 2, state: "done" },
  { label: "Manage",    num: 3, state: "done" },
  { label: "Conflicts", num: 4, state: "active" },
  { label: "Publish",   num: 5, state: "pending" },
  { label: "Gen. History", num: 6, state: "pending" },
];

function Stepper() {
  return (
    <div className={styles.stepper}>
      {STEPS.map((step, i) => (
        <div key={step.num} className={styles.stepItem}>
          <div className={styles.stepContent}>
            <div className={`${styles.stepDot} ${
              step.state === "done"    ? styles.stepDotDone :
              step.state === "active" ? styles.stepDotActive :
                                        styles.stepDotPending
            }`}>
              {step.state === "done" ? "✓" : step.num}
            </div>
            <span className={`${styles.stepLabel} ${
              step.state === "done"    ? styles.stepLabelDone :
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

const FILTER_ALL    = "all";
const FILTER_HARD   = "hard";
const FILTER_MEDIUM = "medium";
const FILTER_SOFT   = "soft";

export default function ConflictsPanel({
  activeTerm,
  conflicts: initialConflicts,
  resolvedCount: initialResolvedCount,
  schedulingExceptions: initialSchedulingExceptions = [],
}) {
  const [conflicts,     setConflicts]     = useState(initialConflicts);
  const [resolvedCount, setResolvedCount] = useState(initialResolvedCount);
  const [resolvingIds,  setResolvingIds]  = useState(new Set());
  const [resolvingAll,  setResolvingAll]  = useState(null); // "hard" | "medium" | "soft" | null
  const [activeFilter,  setActiveFilter]  = useState(FILTER_ALL);
  const [schedulingExceptions, setSchedulingExceptions] = useState(initialSchedulingExceptions);
  const [exceptionBusyIds,     setExceptionBusyIds]     = useState(new Set());

  const hard   = conflicts.filter((c) => c.severity <= 2);
  const medium = conflicts.filter((c) => c.severity === 3);
  const soft   = conflicts.filter((c) => c.severity >= 4);

  const canProceed = hard.length === 0;

  function filterConflicts(f) {
    if (f === FILTER_HARD)   return hard;
    if (f === FILTER_MEDIUM) return medium;
    if (f === FILTER_SOFT)   return soft;
    return conflicts;
  }

  function removeConflict(id) {
    setConflicts((prev) => prev.filter((c) => c.id !== id));
    setResolvedCount((n) => n + 1);
  }

  function handleResolve(id) {
    setResolvingIds((prev) => new Set([...prev, id]));
    resolveConflict(id)
      .then(() => {
        removeConflict(id);
        setResolvingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
      })
      .catch(() => {
        setResolvingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
      });
  }

  function handleResolveAll(group) {
    if (!activeTerm?.id) return;
    const severities = group === FILTER_HARD ? [1, 2] : group === FILTER_MEDIUM ? [3] : [4, 5];
    setResolvingAll(group);
    resolveAllByGroup(activeTerm.id, severities)
      .then(() => {
        setConflicts((prev) => prev.filter((c) => !severities.includes(c.severity)));
        const count = conflicts.filter((c) => severities.includes(c.severity)).length;
        setResolvedCount((n) => n + count);
        setResolvingAll(null);
      })
      .catch(() => setResolvingAll(null));
  }

  function handleApproveException(entryId, reason) {
    setExceptionBusyIds((prev) => new Set([...prev, entryId]));
    approveSchedulingException(entryId, reason)
      .then(() => {
        setSchedulingExceptions((prev) => prev.filter((e) => e.id !== entryId));
        setExceptionBusyIds((prev) => { const s = new Set(prev); s.delete(entryId); return s; });
      })
      .catch(() => {
        setExceptionBusyIds((prev) => { const s = new Set(prev); s.delete(entryId); return s; });
      });
  }

  function handleRejectException(entryId) {
    setExceptionBusyIds((prev) => new Set([...prev, entryId]));
    rejectSchedulingException(entryId)
      .then(() => {
        setSchedulingExceptions((prev) => prev.filter((e) => e.id !== entryId));
        setExceptionBusyIds((prev) => { const s = new Set(prev); s.delete(entryId); return s; });
      })
      .catch(() => {
        setExceptionBusyIds((prev) => { const s = new Set(prev); s.delete(entryId); return s; });
      });
  }

  const visible = filterConflicts(activeFilter);

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Conflict Review</h1>
          <p className={styles.pageSubtitle}>
            Review and resolve scheduling conflicts before publishing the timetable.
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
            {conflicts.length > 0 && (
              <span className={`${styles.metaPill} ${styles.metaPillWarn}`}>
                {conflicts.length} unresolved
              </span>
            )}
            {resolvedCount > 0 && (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                {resolvedCount} resolved
              </span>
            )}
            {schedulingExceptions.length > 0 && (
              <span className={`${styles.metaPill} ${styles.metaPillWarn}`}>
                {schedulingExceptions.length} scheduling exception{schedulingExceptions.length !== 1 ? "s" : ""} to review
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link href="/super-admin/scheduling/manage" className={styles.btnHeaderBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
            Back to Manage
          </Link>
        </div>
      </div>

      {/* Stepper */}
      <Stepper />

      {/* Summary bar */}
      <div className={styles.summaryBar}>
        <div className={`${styles.summaryTile} ${styles.summaryTileHard}`} onClick={() => setActiveFilter(FILTER_HARD)}>
          <span className={styles.summaryTileCount}>{hard.length}</span>
          <span className={styles.summaryTileLabel}>Hard</span>
        </div>
        <div className={`${styles.summaryTile} ${styles.summaryTileMedium}`} onClick={() => setActiveFilter(FILTER_MEDIUM)}>
          <span className={styles.summaryTileCount}>{medium.length}</span>
          <span className={styles.summaryTileLabel}>Medium</span>
        </div>
        <div className={`${styles.summaryTile} ${styles.summaryTileSoft}`} onClick={() => setActiveFilter(FILTER_SOFT)}>
          <span className={styles.summaryTileCount}>{soft.length}</span>
          <span className={styles.summaryTileLabel}>Soft</span>
        </div>
        <div className={`${styles.summaryTile} ${styles.summaryTileOk}`} onClick={() => setActiveFilter(FILTER_ALL)}>
          <span className={styles.summaryTileCount}>{resolvedCount}</span>
          <span className={styles.summaryTileLabel}>Resolved</span>
        </div>
        <div className={styles.summaryDivider} />
        <div className={`${styles.summaryGate} ${canProceed ? styles.summaryGateClear : styles.summaryGateBlocked}`}>
          {canProceed ? (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              Clear to publish
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              {hard.length} hard conflict{hard.length !== 1 ? "s" : ""} must be resolved
            </>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      {conflicts.length > 0 && (
        <div className={styles.filterTabs}>
          {[
            { key: FILTER_ALL,    label: "All",    count: conflicts.length, badgeCls: styles.filterTabBadgeAll },
            { key: FILTER_HARD,   label: "Hard",   count: hard.length,      badgeCls: styles.filterTabBadgeHard },
            { key: FILTER_MEDIUM, label: "Medium", count: medium.length,    badgeCls: styles.filterTabBadgeMedium },
            { key: FILTER_SOFT,   label: "Soft",   count: soft.length,      badgeCls: styles.filterTabBadgeSoft },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`${styles.filterTab} ${activeFilter === tab.key ? styles.filterTabActive : ""}`}
              onClick={() => setActiveFilter(tab.key)}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className={`${styles.filterTabBadge} ${tab.badgeCls}`}>{tab.count}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Conflict groups or empty state */}
      {conflicts.length === 0 ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconGreen}`}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>No conflicts found</p>
          <p className={styles.emptySub}>
            {resolvedCount > 0
              ? `All ${resolvedCount} conflict${resolvedCount !== 1 ? "s" : ""} have been resolved. The schedule is ready to publish.`
              : "The generated schedule has no conflicts. You can proceed to publish."}
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconGreen}`}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <p className={styles.emptyTitle}>No conflicts in this group</p>
          <p className={styles.emptySub}>Switch filter to see other conflict types.</p>
        </div>
      ) : (
        <>
          {(activeFilter === FILTER_ALL || activeFilter === FILTER_HARD) && hard.length > 0 && (
            <ConflictList
              title="Hard Conflicts — must resolve before publishing"
              dotClass={styles.conflictGroupDotHard}
              conflicts={activeFilter === FILTER_ALL ? hard : visible}
              resolvingIds={resolvingIds}
              onResolve={handleResolve}
              onResolveAll={() => handleResolveAll(FILTER_HARD)}
              isResolvingAll={resolvingAll === FILTER_HARD}
            />
          )}
          {(activeFilter === FILTER_ALL || activeFilter === FILTER_MEDIUM) && medium.length > 0 && (
            <ConflictList
              title="Medium Conflicts — recommended to resolve"
              dotClass={styles.conflictGroupDotMedium}
              conflicts={activeFilter === FILTER_ALL ? medium : visible}
              resolvingIds={resolvingIds}
              onResolve={handleResolve}
              onResolveAll={() => handleResolveAll(FILTER_MEDIUM)}
              isResolvingAll={resolvingAll === FILTER_MEDIUM}
            />
          )}
          {(activeFilter === FILTER_ALL || activeFilter === FILTER_SOFT) && soft.length > 0 && (
            <ConflictList
              title="Soft Conflicts — informational, safe to publish"
              dotClass={styles.conflictGroupDotSoft}
              conflicts={activeFilter === FILTER_ALL ? soft : visible}
              resolvingIds={resolvingIds}
              onResolve={handleResolve}
              onResolveAll={() => handleResolveAll(FILTER_SOFT)}
              isResolvingAll={resolvingAll === FILTER_SOFT}
            />
          )}
        </>
      )}

      {/* Early In, Early Out and Break Override exceptions — separate from
          the conflict groups above (and from their hard/medium/soft filter),
          since these aren't real conflicts at all, just soft placements
          awaiting review. */}
      <EarlyCutoffExceptionList
        exceptions={schedulingExceptions}
        busyIds={exceptionBusyIds}
        onApprove={handleApproveException}
        onReject={handleRejectException}
      />

      {/* Footer */}
      <div className={styles.pageFooter}>
        <Link href="/super-admin/scheduling/manage" className={styles.btnFooterBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
          Back to Manage
        </Link>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
          {canProceed ? (
            <Link href="/super-admin/scheduling/publish" className={styles.btnFooterNext}>
              Proceed to Publish
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            </Link>
          ) : (
            <>
              <span className={styles.btnFooterNextDisabled}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                Proceed to Publish
              </span>
              <span className={styles.footerGateNote}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                Resolve {hard.length} hard conflict{hard.length !== 1 ? "s" : ""} first
              </span>
            </>
          )}
        </div>
      </div>

    </div>
  );
}
