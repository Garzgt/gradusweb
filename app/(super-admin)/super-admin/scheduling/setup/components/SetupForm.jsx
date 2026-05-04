"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "../page.module.css";
import ScopeSelector from "./ScopeSelector";
import RegenerationModeSelector from "./RegenerationModeSelector";
import WeeklyClassDays from "./WeeklyClassDays";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };
const YEAR_LEVELS = [1, 2, 3, 4];
const DEFAULT_WEEKLY_CLASS_DAYS = 6;
const STRATEGY_OPTIONS = [
  { value: "auto_best", label: "Auto Best (Top Strategies)" },
  { value: "auto_best_priority", label: "Auto Best + Priority Blocks" },
  { value: "accuracy_first", label: "Max Accuracy (Exhaustive Rebalance)" },
  { value: "scarcity_accuracy", label: "Scarcity Max Accuracy (Exhaustive Rebalance)" },
  { value: "multi_signal_accuracy", label: "Multi-Signal Max Accuracy (Exhaustive Rebalance)" },
  { value: "flex_rescue", label: "Flex Rescue (Strict)" },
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
const STRATEGY_VALUES = new Set(STRATEGY_OPTIONS.map((item) => item.value));

const STEPS = [
  { id: "setup", label: "Setup" },
  { id: "generate", label: "Generate" },
  { id: "manage", label: "Manage" },
  { id: "conflicts", label: "Conflicts" },
  { id: "publish", label: "Publish" },
  { id: "history", label: "History" },
];

const CHECKLIST = [
  { id: "term",        label: "Active academic term is set",        key: null,                    fixLink: "/super-admin/academic-terms",             critical: true  },
  { id: "sections",    label: "Sections exist for this term",       key: "sectionCount",           fixLink: "/super-admin/sections",                   critical: true  },
  { id: "curriculum",  label: "Curriculum versions are active",     key: "curriculumVersionCount", fixLink: "/super-admin/curriculum",                 critical: false },
  { id: "assignments", label: "Teachers have subject assignments",  key: "teacherAssignmentCount", fixLink: "/super-admin/teachers/subject-assignments",critical: true  },
  { id: "availability",label: "Teachers have availability slots",   key: "teacherAvailabilityCount",fixLink: "/super-admin/teachers/availability",      critical: true  },
  { id: "venues",      label: "Active venues are configured",       key: "venueCount",             fixLink: "/super-admin/rooms-venues",               critical: true  },
  { id: "subjects",    label: "Active subjects are defined",        key: "subjectCount",           fixLink: "/super-admin/curriculum/subjects",         critical: false },
];

/* ── localStorage cache ── */
const CACHE_KEY = "gradus_scheduling_setup";

/* Module-level ref so multiple useState lazy calls share one read */
let _boot = null;
function boot() {
  if (_boot !== null) return _boot;
  try { _boot = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") ?? {}; }
  catch { _boot = {}; }
  return _boot;
}

function writeCache(data) {
  _boot = data;
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch {}
}

function normalizeStrategy(value) {
  const normalized = String(value || "").trim();
  return STRATEGY_VALUES.has(normalized) ? normalized : DEFAULT_STRATEGY;
}

function buildDefaultWeeklyDays(programs = []) {
  const defaults = {};

  for (const program of programs) {
    const programId = program?.id;
    if (!programId) continue;

    defaults[programId] = {};
    for (const year of YEAR_LEVELS) {
      defaults[programId][year] = DEFAULT_WEEKLY_CLASS_DAYS;
    }
  }

  return defaults;
}

function mergeWeeklyDaysWithDefaults(weeklyDays = {}, programs = []) {
  const merged = {};

  for (const program of programs) {
    const programId = program?.id;
    if (!programId) continue;

    merged[programId] = {};

    for (const year of YEAR_LEVELS) {
      const rawValue = Number(weeklyDays?.[programId]?.[year]);
      merged[programId][year] =
        Number.isFinite(rawValue) && rawValue >= 1 && rawValue <= 6
          ? rawValue
          : DEFAULT_WEEKLY_CLASS_DAYS;
    }
  }

  return merged;
}

/* ── Tiny SVG icons ── */
function IconArrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

/* ── Component ── */
export default function SetupForm({ activeTerm, readiness, programs, sections, latestLog }) {
  const router = useRouter();
  const initialWeeklyDays = mergeWeeklyDaysWithDefaults(boot().weeklyDays ?? {}, programs);

  /* All state reads from localStorage on first mount via lazy initializers */
  const [scope,             setScope]             = useState(() => boot().scope             ?? "full");
  const [mode,              setMode]              = useState(() => boot().mode              ?? "full");
  const [strategy,          setStrategy]          = useState(() => normalizeStrategy(boot().strategy));
  const [selectedProgramId, setSelectedProgramId] = useState(() => boot().selectedProgramId ?? "");
  const [selectedSectionId, setSelectedSectionId] = useState(() => boot().selectedSectionId ?? "");
  const [notes,             setNotes]             = useState(() => boot().notes             ?? "");
  const [weeklyDays,        setWeeklyDays]        = useState(() => initialWeeklyDays);
  const [filterProgram,     setFilterProgram]     = useState(() => boot().filterProgram     ?? "");
  const [filterYear,        setFilterYear]        = useState(() => boot().filterYear        ?? null);

  /* Persist all config to localStorage whenever anything changes */
  useEffect(() => {
    writeCache({
      scope,
      mode,
      strategy,
      selectedProgramId,
      selectedSectionId,
      notes,
      weeklyDays,
      filterProgram,
      filterYear,
    });
  }, [scope, mode, strategy, selectedProgramId, selectedSectionId, notes, weeklyDays, filterProgram, filterYear]);

  const termId = activeTerm?.id ?? null;

  /* Readiness evaluation (used for warning banner + proceed gate) */
  const items = CHECKLIST.map((c) => ({
    ...c,
    count: c.id === "term" ? (termId ? 1 : 0) : (readiness[c.key] ?? 0),
  }));
  const failed         = items.filter((c) => c.count === 0);
  const criticalFailed = items.some((c) => c.critical && c.count === 0);

  /* Log pill */
  const LOG_STYLE = {
    done:    styles.lastRunDone,
    failed:  styles.lastRunFailed,
    running: styles.lastRunRunning,
    pending: styles.lastRunPending,
  };
  const LOG_LABEL = {
    done: "Last run: Completed", failed: "Last run: Failed",
    running: "Running…",        pending: "Queued",
  };

  /* Proceed */
  function handleProceed() {
    if (criticalFailed || !termId) return;

    writeCache({
      scope,
      mode,
      strategy,
      selectedProgramId,
      selectedSectionId,
      notes,
      weeklyDays,
      filterProgram,
      filterYear,
    });

    const p = new URLSearchParams({ scope, mode, strategy });
    if (scope === "per_program" && selectedProgramId) p.set("programId", selectedProgramId);
    if (scope === "per_section" && selectedSectionId) p.set("sectionId", selectedSectionId);
    if (notes.trim()) p.set("notes", notes.trim());
    router.push(`/super-admin/scheduling/generate?${p.toString()}`);
  }

  function handleReset() {
    setScope("full");
    setMode("full");
    setStrategy(DEFAULT_STRATEGY);
    setSelectedProgramId("");
    setSelectedSectionId("");
    setNotes("");
    setWeeklyDays(buildDefaultWeeklyDays(programs));
    setFilterProgram("");
    setFilterYear(null);
  }

  /* Section filter computed values */
  const filteredSections = sections.filter((s) => {
    if (filterProgram && s.programs?.code !== filterProgram) return false;
    if (filterYear !== null && s.year_level !== filterYear) return false;
    return true;
  });

  return (
    <div className={styles.page}>

      {/* ── Header ── */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Schedule Setup</h1>
          <p className={styles.pageSubtitle}>
            Verify readiness conditions and configure generation parameters before running the scheduler.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <>
                <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                  AY {activeTerm.school_year} &middot;{" "}
                  {SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`}
                </span>
                {activeTerm.is_locked && (
                  <span className={`${styles.metaPill} ${styles.metaPillLocked}`}>Locked</span>
                )}
              </>
            ) : (
              <span className={styles.metaPill}>No Active Term</span>
            )}
            {latestLog && (
              <span className={`${styles.lastRunPill} ${LOG_STYLE[latestLog.status] ?? styles.lastRunPending}`}>
                {LOG_LABEL[latestLog.status] ?? "Queued"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Stepper ── */}
      <div className={styles.stepper}>
        {STEPS.map((step, idx) => {
          const isActive = step.id === "setup";
          return (
            <div key={step.id} className={styles.stepItem}>
              <div className={styles.stepContent}>
                <div className={`${styles.stepDot} ${isActive ? styles.stepDotActive : styles.stepDotPending}`}>
                  {idx + 1}
                </div>
                <span className={`${styles.stepLabel} ${isActive ? styles.stepLabelActive : styles.stepLabelPending}`}>
                  {step.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && <div className={styles.stepConnector} />}
            </div>
          );
        })}
      </div>

      {/* ── Generation Config ── */}
      <div className={styles.configCard}>
        <div className={styles.cardHeader}>
          <span className={`${styles.cardIconWrap} ${styles.cardIconBlue}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M4.93 19.07l1.41-1.41M19.07 19.07l-1.41-1.41M12 2v2M12 20v2M2 12h2M20 12h2" />
            </svg>
          </span>
          <h2 className={styles.cardTitle}>Generation Configuration</h2>
        </div>

        <div className={styles.configBody}>

          {/* Scope */}
          <div className={styles.configSection}>
            <div className={styles.configSectionLabel}>
              <span className={styles.configSectionIcon}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              Generation Scope
            </div>
            <ScopeSelector value={scope} onChange={setScope} disabled={!termId} />

            {scope === "per_program" && (
              <div className={styles.subSelectGroup}>
                <span className={styles.subSelectLabel}>Select Program</span>
                <div className={styles.subSelectWrap}>
                  <select className={styles.subSelect} value={selectedProgramId} onChange={(e) => setSelectedProgramId(e.target.value)}>
                    <option value="">— All programs —</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {scope === "per_section" && (
              <div className={styles.sectionFilter}>

                {/* Department chips — uses full programs prop so all programs appear */}
                <div className={styles.sectionFilterGroup}>
                  <span className={styles.sectionFilterLabel}>Department</span>
                  <div className={styles.filterChips}>
                    <button
                      type="button"
                      className={`${styles.filterChip} ${filterProgram === "" ? styles.filterChipActive : ""}`}
                      onClick={() => { setFilterProgram(""); setSelectedSectionId(""); }}
                    >
                      All
                    </button>
                    {programs.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`${styles.filterChip} ${filterProgram === p.code ? styles.filterChipActive : ""}`}
                        onClick={() => { setFilterProgram(filterProgram === p.code ? "" : p.code); setSelectedSectionId(""); }}
                      >
                        {p.code}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Year level chips */}
                <div className={styles.sectionFilterGroup}>
                  <span className={styles.sectionFilterLabel}>Year Level</span>
                  <div className={styles.filterChips}>
                    <button
                      type="button"
                      className={`${styles.filterChip} ${filterYear === null ? styles.filterChipActive : ""}`}
                      onClick={() => { setFilterYear(null); setSelectedSectionId(""); }}
                    >
                      All
                    </button>
                    {[1, 2, 3, 4].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        className={`${styles.filterChip} ${filterYear === yr ? styles.filterChipActive : ""}`}
                        onClick={() => { setFilterYear(filterYear === yr ? null : yr); setSelectedSectionId(""); }}
                      >
                        Year {yr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section select */}
                <div className={`${styles.sectionFilterGroup} ${styles.sectionFilterGroupFill}`}>
                  <div className={styles.sectionSelectHeader}>
                    <span className={styles.sectionFilterLabel}>Section</span>
                    <span className={`${styles.sectionCountBadge} ${filteredSections.length === 0 ? styles.sectionCountBadgeEmpty : ""}`}>
                      {filteredSections.length} found
                    </span>
                  </div>
                  {filteredSections.length > 0 ? (
                    <div className={styles.subSelectWrap}>
                      <select
                        className={styles.subSelect}
                        value={selectedSectionId}
                        onChange={(e) => setSelectedSectionId(e.target.value)}
                      >
                        <option value="">— Select a section —</option>
                        {filteredSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.section_code} · Year {s.year_level} ({s.programs?.code ?? "—"})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <p className={styles.sectionEmpty}>No sections match the selected filters.</p>
                  )}
                </div>

              </div>
            )}
          </div>

          {/* Mode */}
          <div className={styles.configSection}>
            <div className={styles.configSectionLabel}>
              <span className={styles.configSectionIcon}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-3.51" />
                </svg>
              </span>
              Regeneration Mode
            </div>
            <RegenerationModeSelector value={mode} onChange={setMode} disabled={!termId} />
          </div>

          {/* Strategy */}
          <div className={styles.configSection}>
            <div className={styles.configSectionLabel}>
              <span className={styles.configSectionIcon}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v4M6.4 4.4l2.8 2.8M2 12h4M4.4 17.6l2.8-2.8M12 18v4M17.6 19.6l-2.8-2.8M18 12h4M19.6 6.4l-2.8 2.8" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </span>
              Generation Strategy
            </div>
            <div className={styles.subSelectGroup}>
              <span className={styles.subSelectLabel}>Select Strategy</span>
              <div className={styles.subSelectWrap}>
                <select
                  className={styles.subSelect}
                  value={strategy}
                  onChange={(event) => setStrategy(event.target.value)}
                  disabled={!termId}
                >
                  {STRATEGY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Weekly Class Days */}
          <div className={styles.configSection}>
            <div className={styles.configSectionLabel}>
              <span className={styles.configSectionIcon}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </span>
              Weekly Class Days per Program &amp; Year
            </div>
            <WeeklyClassDays programs={programs} value={weeklyDays} onChange={setWeeklyDays} />
          </div>

          {/* Notes */}
          <div className={styles.configSection}>
            <div className={styles.configSectionLabel}>
              <span className={styles.configSectionIcon}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </span>
              Notes (Optional)
            </div>
            <textarea
              className={styles.notesField}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add a note about this generation run — reason for regeneration, special instructions…"
              maxLength={500}
            />
          </div>

          {/* Warning — detailed */}
          {criticalFailed && (() => {
            const criticalItems    = failed.filter((c) => c.critical);
            const nonCriticalItems = failed.filter((c) => !c.critical);
            return (
              <div className={styles.warningBanner}>
                {/* Header */}
                <div className={styles.warningBannerHead}>
                  <span className={styles.warningBannerIcon}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                  </span>
                  <div>
                    <p className={styles.warningBannerTitle}>
                      Cannot proceed &mdash; {criticalItems.length} critical{" "}
                      {criticalItems.length === 1 ? "check" : "checks"} not met
                    </p>
                    <p className={styles.warningBannerSubtitle}>
                      Resolve all items below before running the scheduler.
                    </p>
                  </div>
                </div>

                {/* Critical item list */}
                <div className={styles.warningItemList}>
                  {criticalItems.map((item) => (
                    <div key={item.id} className={styles.warningItem}>
                      <span className={styles.warningItemDot} />
                      <span className={styles.warningItemLabel}>{item.label}</span>
                      <Link href={item.fixLink} className={styles.warningItemLink}>
                        Fix &rarr;
                      </Link>
                    </div>
                  ))}
                </div>

                {/* Non-critical failures (softer) */}
                {nonCriticalItems.length > 0 && (
                  <div className={styles.warningNonCritical}>
                    <p className={styles.warningNonCriticalTitle}>Also failing (non-blocking)</p>
                    {nonCriticalItems.map((item) => (
                      <div key={item.id} className={styles.warningNonCriticalItem}>
                        <span className={styles.warningNonCriticalDot} />
                        <span className={styles.warningNonCriticalLabel}>{item.label}</span>
                        <Link href={item.fixLink} className={styles.warningNonCriticalLink}>
                          Fix &rarr;
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        <div className={styles.configFooter}>
          <button type="button" className={styles.btnReset} onClick={handleReset}>
            Reset
          </button>
          <button
            type="button"
            className={styles.btnProceed}
            onClick={handleProceed}
            disabled={criticalFailed || !termId}
          >
            Proceed to Generation <IconArrow />
          </button>
        </div>
      </div>

    </div>
  );
}
