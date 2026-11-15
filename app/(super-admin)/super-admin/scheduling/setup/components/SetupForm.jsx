"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "../page.module.css";
import WeeklyClassDays from "./WeeklyClassDays";
import GenerationWindowControl from "./GenerationWindowControl";
import TeachersFollowWindowToggle from "./TeachersFollowWindowToggle";
import EarlyStartEarlyEndControl from "./EarlyStartEarlyEndControl";
import ForceLectureSingleDayToggle from "./ForceLectureSingleDayToggle";
import HourlyStartsOnlyToggle from "./HourlyStartsOnlyToggle";
import { saveWeeklyClassDayCapsAction } from "../actions/weeklyClassDaysActions";
import { setGenerationStartTime, setGenerationEndTime } from "../actions/generationWindowActions";
import { setTeachersFollowWindow } from "../actions/teachersFollowWindowActions";
import { setEarlyDayCutoffTime } from "../actions/earlyDayCutoffActions";
import { setForceLectureSingleDay } from "../actions/forceLectureSingleDayActions";
import { setHourlyStartsOnly } from "../actions/hourlyStartsOnlyActions";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };
const YEAR_LEVELS = [1, 2, 3, 4];
const DEFAULT_WEEKLY_CLASS_DAYS = 6;

const STEPS = [
  { id: "setup", label: "Setup" },
  { id: "generate", label: "Generate" },
  { id: "manage", label: "Manage" },
  { id: "conflicts", label: "Conflicts" },
  { id: "publish", label: "Publish" },
  { id: "history", label: "Gen. History" },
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

// Pure derivation, no DB call — the ceiling on Weekly Class Days for one
// program+year that already-saved sections force, given the live local
// `sections` state (see the component's own useMemo below). A section's
// own blocked_days is the binding constraint: raising the weekly days
// target above 6 minus the MOST any one section for that program+year
// already blocks would make that section's own target mathematically
// unreachable (mirrors sectionActions.js's own check, which catches the
// inverse case — a section's blocked_days exceeding an already-configured
// target — at section save time). Recomputed on every `sections` change
// (not just on page load) so editing a section's block days inside
// WeeklyClassDaysCellModal.jsx immediately loosens or tightens this
// ceiling for the whole session, no reload needed. Only the single most-
// restrictive section per program+year is kept, since that's the one that
// actually sets the ceiling.
function computeSectionBlockDayCeilings(sections) {
  const ceilings = {};
  for (const s of sections ?? []) {
    const blockedCount = (s.blocked_days ?? []).length;
    if (blockedCount === 0 || !s.program_id || !s.year_level) continue;
    if (!ceilings[s.program_id]) ceilings[s.program_id] = {};
    const existing = ceilings[s.program_id][s.year_level];
    if (!existing || blockedCount > existing.blockedCount) {
      ceilings[s.program_id][s.year_level] = {
        blockedCount,
        ceiling: 6 - blockedCount,
        sectionCode: s.section_code,
      };
    }
  }
  return ceilings;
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
export default function SetupForm({ activeTerm, readiness, programs, sections: initialSections, latestLog, initialWeeklyDays: dbWeeklyDays, initialGenerationEndTime, initialGenerationStartTime, initialIgnoreTeacherWindow, initialEarlyDayCutoffTime, initialForceLectureSingleDay, initialHourlyStartsOnly }) {
  const router = useRouter();
  // Weekly Class Days is sourced from the database, scoped to this term —
  // not from the shared localStorage cache — so each semester keeps its own
  // independent configuration instead of the two overwriting each other.
  const initialWeeklyDays = mergeWeeklyDaysWithDefaults(dbWeeklyDays ?? {}, programs);

  /* All state reads from localStorage on first mount via lazy initializers */
  const [notes,             setNotes]             = useState(() => boot().notes             ?? "");
  const [weeklyDays,        setWeeklyDays]        = useState(() => initialWeeklyDays);

  // Local, live copy of the sections list (id, section_code, year_level,
  // semester, program_id, blocked_days) — WeeklyClassDaysCellModal.jsx
  // reads/edits a program+year's slice of this directly, updating it
  // optimistically after each section's own blocked_days save succeeds, so
  // the ceiling below reacts immediately without a page reload.
  const [sections, setSections] = useState(() => initialSections ?? []);

  function handleSectionBlockedDaysSaved(sectionId, newBlockedDays) {
    setSections((prev) => prev.map((s) =>
      s.id === sectionId ? { ...s, blocked_days: newBlockedDays } : s
    ));
  }

  const sectionBlockDayCeilings = useMemo(
    () => computeSectionBlockDayCeilings(sections),
    [sections]
  );

  // Generation start/end time are sourced from the database too (not
  // cached locally) — they're shared, global settings, not a per-visit
  // draft. One shared "isSaving"/"error" pair covers both, since they're
  // presented as one combined range control (GenerationWindowControl).
  const [generationEndTime,          setGenerationEndTimeState]     = useState(initialGenerationEndTime ?? "17:30");
  const [generationStartTime,        setGenerationStartTimeState]   = useState(initialGenerationStartTime ?? "07:00");
  const [isAdjustingGenerationEnd,   setIsAdjustingGenerationEnd]   = useState(false);
  const [generationEndError,         setGenerationEndError]         = useState(null);

  // Live, reversible generation-time rule — not a rewrite of
  // teacher_availability rows. See lib/schedulingHours.js.
  const [teachersFollowWindow,       setTeachersFollowWindowState]  = useState(Boolean(initialIgnoreTeacherWindow));
  const [isSavingTeachersFollow,     setIsSavingTeachersFollow]     = useState(false);

  const [earlyDayCutoffTime,            setEarlyDayCutoffTimeState]         = useState(initialEarlyDayCutoffTime ?? "15:00");
  const [isAdjustingEarlyDayCutoff,     setIsAdjustingEarlyDayCutoff]       = useState(false);
  const [earlyDayCutoffError,           setEarlyDayCutoffError]             = useState(null);

  // Same live, reversible generation-time rule shape as teachersFollowWindow
  // above — see lib/schedulingHours.js's force_lecture_single_day /
  // hourly_starts_only.
  const [forceLectureSingleDay,      setForceLectureSingleDayState] = useState(Boolean(initialForceLectureSingleDay));
  const [isSavingForceLectureSingleDay, setIsSavingForceLectureSingleDay] = useState(false);
  const [forceLectureSingleDayError, setForceLectureSingleDayError] = useState(null);

  const [hourlyStartsOnly,           setHourlyStartsOnlyState]      = useState(Boolean(initialHourlyStartsOnly));
  const [isSavingHourlyStartsOnly,   setIsSavingHourlyStartsOnly]   = useState(false);
  // Server can refuse to turn this on (generation start/end time isn't on
  // the hour yet) — see lib/schedulingHours.js's updateHourlyStartsOnly.
  const [hourlyStartsOnlyError,      setHourlyStartsOnlyError]      = useState(null);

  /* Persist all config to localStorage whenever anything changes */
  useEffect(() => {
    writeCache({ notes, weeklyDays });
  }, [notes, weeklyDays]);

  const termId = activeTerm?.id ?? null;

  /* Persist Weekly Class Days to the database, scoped to this term —
     debounced so rapid stepper clicks don't fire a write per click. Skips
     the very first render, since that value is the one we just loaded FROM
     the database. isSavingWeeklyDays covers the WHOLE window from "value
     just changed" through "the debounced write actually resolved" — not
     just the network call itself — so WeeklyClassDaysCellModal.jsx's
     status bar reads "saving" immediately on a stepper click rather than
     only once the 800ms debounce finally fires. */
  const skipNextWeeklyDaysSave = useRef(true);
  const [isSavingWeeklyDays, setIsSavingWeeklyDays] = useState(false);
  useEffect(() => {
    if (skipNextWeeklyDaysSave.current) {
      skipNextWeeklyDaysSave.current = false;
      return;
    }
    if (!termId) return;

    let cancelled = false;
    setIsSavingWeeklyDays(true);
    const timer = setTimeout(async () => {
      try {
        await saveWeeklyClassDayCapsAction(termId, weeklyDays);
      } finally {
        if (!cancelled) setIsSavingWeeklyDays(false);
      }
    }, 800);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [weeklyDays, termId]);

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

  /* Proceed — generation is always full schedule / full regeneration now
     (see generateActions.js's startGeneration), so there's nothing scope-
     or mode-related left to pass through the URL. */
  function handleProceed() {
    if (criticalFailed || !termId) return;

    writeCache({ notes, weeklyDays });

    const p = new URLSearchParams();
    if (notes.trim()) p.set("notes", notes.trim());
    const qs = p.toString();
    router.push(`/super-admin/scheduling/generate${qs ? `?${qs}` : ""}`);
  }

  function handleReset() {
    setNotes("");
    setWeeklyDays(buildDefaultWeeklyDays(programs));
  }

  // Both now RETURN the server's result (not just a void side effect) —
  // GenerationWindowControl.jsx's own handleStartChange needs to know
  // whether its auto-bump-end-up call actually succeeded before deciding
  // whether to go ahead with the start-time change at all. Without this,
  // a failed bump (a real possibility now that the ceiling-to-ceiling gap
  // is a single 30-minute step instead of the old 10.5-hour buffer — e.g.
  // picking the latest allowed start, 23:00, requires bumping end to
  // exactly the 23:30 ceiling) still let the start change through,
  // immediately failing it too for a DIFFERENT, more confusing reason
  // ("end must be after start") that masked what actually went wrong.
  async function handleSetGenerationStartTime(newStartTime) {
    setGenerationEndError(null);
    const previous = generationStartTime;
    setGenerationStartTimeState(newStartTime); // optimistic
    setIsAdjustingGenerationEnd(true);
    const result = await setGenerationStartTime(newStartTime);
    setIsAdjustingGenerationEnd(false);
    if (result.success) {
      // A successful raise can also push the Early In, Early Out cutoff
      // time up, to keep it at least as late as the new start — see
      // updateGenerationDayStartTime's own comment in lib/schedulingHours.js.
      if (result.earlyDayCutoffTime) setEarlyDayCutoffTimeState(result.earlyDayCutoffTime);
    } else {
      setGenerationStartTimeState(previous);
      if (result.message) setGenerationEndError(result.message);
    }
    return result;
  }

  async function handleSetGenerationEndTime(newEndTime) {
    setGenerationEndError(null);
    const previous = generationEndTime;
    setGenerationEndTimeState(newEndTime); // optimistic
    setIsAdjustingGenerationEnd(true);
    const result = await setGenerationEndTime(newEndTime);
    setIsAdjustingGenerationEnd(false);
    if (result.success) {
      // A successful change can also pull Manage's own end time up, or the
      // Early In, Early Out cutoff time down, to match — see
      // updateGenerationDayEndTime's own comment in lib/schedulingHours.js.
      if (result.earlyDayCutoffTime) setEarlyDayCutoffTimeState(result.earlyDayCutoffTime);
    } else {
      setGenerationEndTimeState(previous);
      if (result.message) setGenerationEndError(result.message);
    }
    return result;
  }

  async function handleToggleTeachersFollowWindow(nextValue) {
    setIsSavingTeachersFollow(true);
    // Optimistic — reverted below only if the save actually fails.
    setTeachersFollowWindowState(nextValue);
    const result = await setTeachersFollowWindow(nextValue);
    setIsSavingTeachersFollow(false);
    if (!result?.success) {
      setTeachersFollowWindowState(!nextValue);
    }
  }

  async function handleToggleForceLectureSingleDay(nextValue) {
    setForceLectureSingleDayError(null);
    setIsSavingForceLectureSingleDay(true);
    setForceLectureSingleDayState(nextValue);
    const result = await setForceLectureSingleDay(nextValue);
    setIsSavingForceLectureSingleDay(false);
    if (!result?.success) {
      setForceLectureSingleDayState(!nextValue);
      if (result?.message) setForceLectureSingleDayError(result.message);
    }
  }

  async function handleToggleHourlyStartsOnly(nextValue) {
    setHourlyStartsOnlyError(null);
    setIsSavingHourlyStartsOnly(true);
    setHourlyStartsOnlyState(nextValue);
    const result = await setHourlyStartsOnly(nextValue);
    setIsSavingHourlyStartsOnly(false);
    if (!result?.success) {
      setHourlyStartsOnlyState(!nextValue);
      // Most likely reason: generation start/end time isn't on the hour
      // yet — see updateHourlyStartsOnly's own guard in lib/schedulingHours.js.
      if (result?.message) setHourlyStartsOnlyError(result.message);
    }
  }

  async function handleSetEarlyDayCutoffTime(newTime) {
    setEarlyDayCutoffError(null);
    const previous = earlyDayCutoffTime;
    setEarlyDayCutoffTimeState(newTime); // optimistic
    setIsAdjustingEarlyDayCutoff(true);
    const result = await setEarlyDayCutoffTime(newTime);
    setIsAdjustingEarlyDayCutoff(false);
    if (!result.success) {
      setEarlyDayCutoffTimeState(previous);
      if (result.message) setEarlyDayCutoffError(result.message);
    }
  }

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
                  {activeTerm.is_summer ? "Summer Term" : (SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`)}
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
            <WeeklyClassDays
              programs={programs}
              value={weeklyDays}
              onChange={setWeeklyDays}
              isSavingWeeklyDays={isSavingWeeklyDays}
              blockDayCeilings={sectionBlockDayCeilings}
              sections={sections}
              termId={termId}
              onSectionBlockedDaysSaved={handleSectionBlockedDaysSaved}
            />
          </div>

          {/* Generation End Time */}
          <div className={styles.configSection}>
            <div className={styles.configSectionLabel}>
              <span className={styles.configSectionIcon}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
              Generation Settings
            </div>
            <div className={styles.genTimePanel}>
              <GenerationWindowControl
                startTime={generationStartTime}
                endTime={generationEndTime}
                isSaving={isAdjustingGenerationEnd}
                onChangeStart={handleSetGenerationStartTime}
                onChangeEnd={handleSetGenerationEndTime}
              />
              <EarlyStartEarlyEndControl
                cutoffTime={earlyDayCutoffTime}
                isAdjustingCutoff={isAdjustingEarlyDayCutoff}
                onChangeCutoff={handleSetEarlyDayCutoffTime}
                ceilingTime={generationEndTime}
                startTime={generationStartTime}
              />
              <TeachersFollowWindowToggle
                checked={teachersFollowWindow}
                isSaving={isSavingTeachersFollow}
                onChange={handleToggleTeachersFollowWindow}
              />
              <ForceLectureSingleDayToggle
                checked={forceLectureSingleDay}
                isSaving={isSavingForceLectureSingleDay}
                onChange={handleToggleForceLectureSingleDay}
              />
              <HourlyStartsOnlyToggle
                checked={hourlyStartsOnly}
                isSaving={isSavingHourlyStartsOnly}
                onChange={handleToggleHourlyStartsOnly}
              />
            </div>
            {(generationEndError || earlyDayCutoffError || forceLectureSingleDayError || hourlyStartsOnlyError) && (
              <p className={styles.genEndError}>{generationEndError || earlyDayCutoffError || forceLectureSingleDayError || hourlyStartsOnlyError}</p>
            )}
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
