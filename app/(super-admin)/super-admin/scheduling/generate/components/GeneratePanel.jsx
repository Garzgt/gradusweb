"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import { startGeneration, getJobStatus, cancelGeneration } from "../actions/generateActions";
import GenerationProgress from "./GenerationProgress";
import GenerationSummary from "./GenerationSummary";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

const STEPS = [
  { id: "setup",     label: "Setup" },
  { id: "generate",  label: "Generate" },
  { id: "manage",    label: "Manage" },
  { id: "conflicts", label: "Conflicts" },
  { id: "publish",   label: "Publish" },
  { id: "history",   label: "History" },
];

const SCOPE_LABEL = {
  full:        "Full Schedule",
  per_program: "By Program",
  per_section: "By Section",
};

const MODE_LABEL = {
  full:     "Full Regeneration",
  scoped:   "Scoped Run",
  targeted: "Targeted Correction",
};

const STATUS_STYLE = {
  done:    styles.lastRunDone,
  failed:  styles.lastRunFailed,
  running: styles.lastRunRunning,
  pending: styles.lastRunPending,
};

const STATUS_LABEL = {
  done:    "Completed",
  failed:  "Failed",
  running: "Running",
  pending: "Queued",
};

const SETUP_CACHE_KEY = "gradus_scheduling_setup";
const YEAR_LEVELS = [1, 2, 3, 4];
const STRATEGY_OPTIONS = [
  { value: "auto_best", label: "Auto Best (Top Strategies)" },
  { value: "auto_best_priority", label: "Auto Best + Priority Blocks" },
  { value: "long_block_priority", label: "Long Block Priority (Combined > Split > Single > Flexible > Split Lec)" },
  { value: "long_block_rescue", label: "Long Block Rescue (Bottleneck + Priority Blocks)" },
  { value: "venue_pressure_blocks", label: "Venue Pressure + Priority Blocks" },
  { value: "day_cap_blocks", label: "Day Cap + Priority Blocks" },
  { value: "day_cap_tightest_first", label: "Day Cap Tightest First" },
  { value: "session_density_first", label: "Session Density First (1.5h + Gap Smoothing)" },
  { value: "bottleneck_rescue", label: "Bottleneck Rescue (Long Block + Split)" },
  { value: "venue_pressure_constraints", label: "Venue Pressure First" },
  { value: "year_desc_constraints", label: "Year 4 -> 1 (Constrained)" },
  { value: "constraints_only", label: "Most Constrained First" },
  { value: "constraints_reverse_subjects", label: "Most Constrained First (Reverse Subjects)" },
  { value: "year_asc_constraints", label: "Year 1 -> 4 (Constrained)" },
  { value: "year_asc_reverse_subjects", label: "Year 1 -> 4 (Reverse Subjects)" },
  { value: "year_desc_reverse_subjects", label: "Year 4 -> 1 (Reverse Subjects)" },
];
const DEFAULT_STRATEGY = "auto_best";
const STRATEGY_LABEL = STRATEGY_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label;
  return acc;
}, {});
const STRATEGY_VALUES = new Set(STRATEGY_OPTIONS.map((option) => option.value));

function normalizeStrategy(value) {
  const normalized = String(value || "").trim();
  return STRATEGY_VALUES.has(normalized) ? normalized : DEFAULT_STRATEGY;
}

function normalizeWeeklyDaysToRules(weeklyDays) {
  const byProgramYear = new Map();

  for (const [programId, yearMap] of Object.entries(weeklyDays || {})) {
    if (!programId) continue;

    for (const year of YEAR_LEVELS) {
      const rawDays = Number(yearMap?.[year]);
      if (!Number.isFinite(rawDays)) continue;

      const maxDaysPerWeek = Math.max(1, Math.min(6, Math.trunc(rawDays)));
      byProgramYear.set(`${programId}|${year}`, {
        program_id: programId,
        year_level: year,
        max_days_per_week: maxDaysPerWeek,
      });
    }
  }

  return [...byProgramYear.values()];
}

function getSectionDayCapRulesFromSetupCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETUP_CACHE_KEY) || "{}");
    return normalizeWeeklyDaysToRules(parsed?.weeklyDays || {});
  } catch {
    return [];
  }
}

function IconPlay() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

export default function GeneratePanel({
  activeTerm,
  recentLogs,
  scope,
  mode,
  strategy,
  programId,
  sectionId,
  notes,
  selectedProgram,
  selectedSection,
  onBack,
}) {
  /* Auto-resume if latest log is still in-flight */
  const [activeJob, setActiveJob] = useState(() => {
    const latest = recentLogs?.[0];
    if (latest?.status === "pending" || latest?.status === "running") return latest;
    return null;
  });
  const [isStarting,    setIsStarting]    = useState(false);
  const [isCancelling,  setIsCancelling]  = useState(false);
  const [startError,    setStartError]    = useState(null);
  const [recentRuns,    setRecentRuns]    = useState(recentLogs ?? []);
  const [selectedStrategy, setSelectedStrategy] = useState(() => normalizeStrategy(strategy));
  const [bigRocksAbTest, setBigRocksAbTest] = useState(false);
  const [forceLectureOnlyFlexible, setForceLectureOnlyFlexible] = useState(false);

  useEffect(() => {
    setSelectedStrategy(normalizeStrategy(strategy));
  }, [strategy]);

  /* Poll while a job is active — setInterval callback is lint-safe */
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status !== "pending" && activeJob.status !== "running") return;

    const jobId = activeJob.id;

    const interval = setInterval(() => {
      getJobStatus(jobId).then((updated) => {
        if (!updated) return;
        setActiveJob(updated);
        if (updated.status === "done" || updated.status === "failed") {
          setRecentRuns((prev) => {
            const without = prev.filter((r) => r.id !== updated.id);
            return [updated, ...without];
          });
        }
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [activeJob]);

  const termId = activeTerm?.id ?? null;

  async function handleStart() {
    setStartError(null);
    setIsStarting(true);
    try {
      const sectionDayCapRules = getSectionDayCapRulesFromSetupCache();

      const result = await startGeneration({
        scope,
        mode,
        programId:  scope === "per_program" ? (programId  ?? undefined) : undefined,
        sectionId:  scope === "per_section" ? (sectionId  ?? undefined) : undefined,
        notes,
      });
      const newJob = {
        id: result.logId,
        status: "pending",
        scope,
        regeneration_mode: mode,
        strategy: selectedStrategy,
        started_at: null,
        finished_at: null,
        summary: {},
        notes: notes || null,
        created_at: new Date().toISOString(),
      };
      setActiveJob(newJob);
      setRecentRuns((prev) => [newJob, ...prev.slice(0, 4)]);
      fetch("/api/super-admin/scheduling/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logId: result.logId,
          termId: result.termId,
          sectionId: scope === "per_section" ? sectionId : undefined,
          strategy: selectedStrategy,
          sectionDayCapRules,
          bigRocksAbTest,
          forceLectureOnlyFlexible,
        }),
      }).catch(() => {});
    } catch (e) {
      setStartError(e.message ?? "Failed to start generation.");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleCancel() {
    if (!activeJob) return;
    setIsCancelling(true);
    const jobId = activeJob.id;
    try {
      await cancelGeneration(jobId);
      const cancelled = { ...activeJob, status: "failed", summary: { error: "Cancelled by user" }, finished_at: new Date().toISOString() };
      setActiveJob(null);
      setRecentRuns((prev) => {
        const without = prev.filter((r) => r.id !== jobId);
        return [cancelled, ...without];
      });
    } catch {
      /* best-effort — don't break UI on cancel error */
    } finally {
      setIsCancelling(false);
    }
  }

  function handleRunAgain() {
    setActiveJob(null);
    setStartError(null);
  }

  const isActive = activeJob?.status === "pending" || activeJob?.status === "running";
  const isDone   = activeJob?.status === "done";
  const isFailed = activeJob?.status === "failed";

  return (
    <div className={styles.page}>

      {/* ── Header ── */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Schedule Generation</h1>
          <p className={styles.pageSubtitle}>
            Review your configuration and start the schedule generation run.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                AY {activeTerm.school_year} &middot;{" "}
                {SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`}
              </span>
            ) : (
              <span className={styles.metaPill}>No Active Term</span>
            )}
          </div>
        </div>
        {onBack ? (
          <button type="button" onClick={onBack} className={styles.backLink}>
            ← Back to Setup
          </button>
        ) : (
          <Link href="/super-admin/scheduling/setup" className={styles.backLink}>
            ← Back to Setup
          </Link>
        )}
      </div>

      {/* ── Stepper ── */}
      <div className={styles.stepper}>
        {STEPS.map((step, idx) => {
          const isDoneStep   = step.id === "setup";
          const isActiveStep = step.id === "generate";
          const dot   = isDoneStep ? styles.stepDotDone   : isActiveStep ? styles.stepDotActive   : styles.stepDotPending;
          const label = isDoneStep ? styles.stepLabelDone : isActiveStep ? styles.stepLabelActive : styles.stepLabelPending;
          return (
            <div key={step.id} className={styles.stepItem}>
              <div className={styles.stepContent}>
                <div className={`${styles.stepDot} ${dot}`}>
                  {isDoneStep ? (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    idx + 1
                  )}
                </div>
                <span className={`${styles.stepLabel} ${label}`}>{step.label}</span>
              </div>
              {idx < STEPS.length - 1 && (
                <div className={`${styles.stepConnector} ${isDoneStep ? styles.stepConnectorDone : ""}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* ── Body ── */}
      <div className={styles.bodyGrid}>

        {/* ── Left: Status card ── */}
        <div className={`${styles.card} ${styles.statusCard}`}>
          <div className={styles.cardHeader}>
            <span className={`${styles.cardIconWrap} ${isDone ? styles.cardIconGreen : isFailed ? styles.cardIconRed : styles.cardIconBlue}`}>
              {isDone ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : isFailed ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M4.93 19.07l1.41-1.41M19.07 19.07l-1.41-1.41M12 2v2M12 20v2M2 12h2M20 12h2" />
                </svg>
              )}
            </span>
            <h2 className={styles.cardTitle}>
              {isDone ? "Generation Complete" : isFailed ? "Generation Failed" : isActive ? "Generation In Progress" : "Ready to Generate"}
            </h2>
            {isDone  && <span className={`${styles.cardBadge} ${styles.cardBadgeGreen}`}>Done</span>}
            {isFailed && <span className={`${styles.cardBadge} ${styles.cardBadgeRed}`}>Failed</span>}
          </div>

          <div className={styles.statusCardBody}>
            {!activeJob && (
              <div className={styles.idleWrap}>
                <div className={styles.idleIconWrap}>
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M4.93 19.07l1.41-1.41M19.07 19.07l-1.41-1.41M12 2v2M12 20v2M2 12h2M20 12h2" />
                  </svg>
                </div>
                <p className={styles.idleTitle}>The scheduler is ready</p>
                <p className={styles.idleSub}>
                  Review your configuration on the right, then click Start Generation to run.
                </p>
                {!termId && (
                  <p className={styles.idleError}>No active academic term — set one before generating.</p>
                )}
              </div>
            )}

            {isActive && <GenerationProgress job={activeJob} />}
            {(isDone || isFailed) && <GenerationSummary job={activeJob} />}
          </div>

          <div className={styles.statusCardFooter}>
            {startError && <p className={styles.startError}>{startError}</p>}

            {!activeJob && (
              <button
                type="button"
                className={styles.btnStart}
                onClick={handleStart}
                disabled={isStarting || !termId}
              >
                {isStarting ? (
                  <>
                    <span className={styles.btnSpinner} />
                    Starting…
                  </>
                ) : (
                  <>
                    <IconPlay />
                    Start Generation
                  </>
                )}
              </button>
            )}

            {isActive && (
              <button
                type="button"
                className={styles.btnCancel}
                onClick={handleCancel}
                disabled={isCancelling}
              >
                {isCancelling ? "Cancelling…" : "Cancel Run"}
              </button>
            )}

            {isDone && (
              <div className={styles.footerRow}>
                <button type="button" className={styles.btnRunAgain} onClick={handleRunAgain}>
                  Run Again
                </button>
                <Link href="/super-admin/scheduling/manage" className={styles.btnManage}>
                  Manage Schedule →
                </Link>
              </div>
            )}

            {isFailed && (
              <div className={styles.footerRow}>
                <Link href="/super-admin/scheduling/setup" className={styles.btnBackSetup}>
                  ← Back to Setup
                </Link>
                <button type="button" className={styles.btnRetry} onClick={handleRunAgain}>
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Right: Sidebar ── */}
        <div className={styles.sideStack}>

          {/* Config Summary */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={`${styles.cardIconWrap} ${styles.cardIconBlue}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </span>
              <h2 className={styles.cardTitle}>Configuration</h2>
            </div>
            <div className={styles.configSummaryBody}>
              <div className={styles.configSummaryItem}>
                <span className={styles.configSummaryLabel}>Scope</span>
                <span className={styles.configSummaryBadge}>{SCOPE_LABEL[scope] ?? scope}</span>
              </div>
              <div className={styles.configSummaryItem}>
                <span className={styles.configSummaryLabel}>Mode</span>
                <span className={styles.configSummaryBadge}>{MODE_LABEL[mode] ?? mode}</span>
              </div>
              <div className={styles.configSummaryItem}>
                <span className={styles.configSummaryLabel}>Strategy</span>
                <div className={styles.configSummaryControl}>
                  <select
                    className={styles.configSummarySelect}
                    value={selectedStrategy}
                    onChange={(event) => setSelectedStrategy(event.target.value)}
                    disabled={isActive || isStarting}
                  >
                    {STRATEGY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <span className={styles.configSummarySelectHint}>
                    {STRATEGY_LABEL[selectedStrategy] ?? STRATEGY_LABEL[DEFAULT_STRATEGY]}
                  </span>
                </div>
              </div>
              <div className={styles.configSummaryItem}>
                <span className={styles.configSummaryLabel}>Big Rocks A/B</span>
                <label className={styles.configSummaryToggle}>
                  <input
                    type="checkbox"
                    checked={bigRocksAbTest}
                    onChange={(event) => setBigRocksAbTest(event.target.checked)}
                    disabled={isActive || isStarting}
                  />
                  <span className={styles.configSummaryToggleText}>
                    Compare with Big Rocks off
                  </span>
                </label>
              </div>
              <div className={styles.configSummaryItem}>
                <span className={styles.configSummaryLabel}>Lecture-only Flex</span>
                <label className={styles.configSummaryToggle}>
                  <input
                    type="checkbox"
                    checked={forceLectureOnlyFlexible}
                    onChange={(event) => setForceLectureOnlyFlexible(event.target.checked)}
                    disabled={isActive || isStarting}
                  />
                  <span className={styles.configSummaryToggleText}>
                    Treat lecture-only as flexible
                  </span>
                </label>
              </div>
              {scope === "per_program" && (
                <div className={styles.configSummaryItem}>
                  <span className={styles.configSummaryLabel}>Program</span>
                  <span className={styles.configSummaryValue}>
                    {selectedProgram
                      ? `${selectedProgram.code} — ${selectedProgram.name}`
                      : programId ? "(loading…)" : "—"}
                  </span>
                </div>
              )}
              {scope === "per_section" && (
                <div className={styles.configSummaryItem}>
                  <span className={styles.configSummaryLabel}>Section</span>
                  <span className={styles.configSummaryValue}>
                    {selectedSection
                      ? `${selectedSection.section_code} (${selectedSection.programs?.code ?? "—"})`
                      : sectionId ? "(loading…)" : "—"}
                  </span>
                </div>
              )}
              {notes ? (
                <div className={styles.configSummaryItem}>
                  <span className={styles.configSummaryLabel}>Notes</span>
                  <span className={`${styles.configSummaryValue} ${styles.configSummaryNotes}`}>{notes}</span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Recent Runs */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={`${styles.cardIconWrap} ${styles.cardIconBlue}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
              <h2 className={styles.cardTitle}>Recent Runs</h2>
            </div>
            <div className={styles.recentRunsBody}>
              {recentRuns.length === 0 ? (
                <p className={styles.runsEmpty}>No generation runs yet for this term.</p>
              ) : (
                recentRuns.map((run) => (
                  <div key={run.id} className={styles.runItem}>
                    <div className={styles.runItemLeft}>
                      <span className={`${styles.runDot} ${run.status === "done" ? styles.runDotDone : run.status === "failed" ? styles.runDotFailed : run.status === "running" ? styles.runDotRunning : styles.runDotPending}`} />
                      <div>
                        <span className={`${styles.lastRunPill} ${STATUS_STYLE[run.status] ?? styles.lastRunPending}`}>
                          {STATUS_LABEL[run.status] ?? "Queued"}
                        </span>
                        <p className={styles.runMeta}>
                          {SCOPE_LABEL[run.scope] ?? run.scope} &middot; {MODE_LABEL[run.regeneration_mode] ?? run.regeneration_mode}
                          {run.summary?.duration_ms != null
                            ? ` · ${(run.summary.duration_ms / 1000).toFixed(1)}s`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <span className={styles.runDate}>
                      {run.created_at
                        ? new Date(run.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                        : "—"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
