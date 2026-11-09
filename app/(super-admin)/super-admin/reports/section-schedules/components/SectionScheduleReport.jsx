"use client";
import { useState, useEffect } from "react";
import styles from "../page.module.css";
import ScheduleFilterBar from "./ScheduleFilterBar";
import ScheduleTable from "./ScheduleTable";
import CourseTable from "./CourseTable";
import { getEntriesForSection, getSubjectsForSection } from "../actions/reportActions";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };
const DAY_SHORT_LABEL = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };

function termSemLabel(t) {
  if (!t) return "—";
  return t.is_summer ? "Summer Term" : (SEMESTER_LABEL[t.semester] ?? `Semester ${t.semester ?? "—"}`);
}

function SectionInfoBar({ section, entries, activeTerm }) {
  const conflictCount = entries.filter((e) => e.conflict_flag).length;
  const totalMinutes  = entries.reduce((acc, e) => acc + (e.duration_minutes ?? 0), 0);
  const totalHours    = (totalMinutes / 60).toFixed(1);
  const blockedDays   = section?.blocked_days ?? [];

  return (
    <div className={styles.sectionInfoBar}>
      <div className={styles.sectionInfoLeft}>
        <span className={styles.sectionCodeBadge}>{section.section_code}</span>
        <div className={styles.sectionMeta}>
          <p className={styles.sectionMetaTitle}>
            {section.programs?.name ?? section.programs?.code ?? "—"} · Year {section.year_level}
          </p>
          <p className={styles.sectionMetaSub}>
            {activeTerm?.school_year ?? "—"} · {termSemLabel(activeTerm)}
          </p>
        </div>
      </div>
      <div className={styles.sectionInfoStats}>
        {blockedDays.length > 0 && (
          <span className={styles.satBlockedBadge}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
            </svg>
            {blockedDays.map((d) => DAY_SHORT_LABEL[d]).join(", ")} blocked
          </span>
        )}
        <div className={styles.sectionStat}>
          <span className={styles.sectionStatValue}>{entries.length}</span>
          <span className={styles.sectionStatLabel}>Scheduled</span>
        </div>
        <div className={styles.sectionStat}>
          <span className={`${styles.sectionStatValue} ${conflictCount > 0 ? styles.sectionStatValueConflict : ""}`}>
            {conflictCount}
          </span>
          <span className={styles.sectionStatLabel}>Conflicts</span>
        </div>
        <div className={styles.sectionStat}>
          <span className={styles.sectionStatValue}>{totalHours}h</span>
          <span className={styles.sectionStatLabel}>Weekly Hrs</span>
        </div>
      </div>
    </div>
  );
}

export default function SectionScheduleReport({
  activeTerm,
  programs,
  sections,
  totalEntries,
  dayEndTime,
  dayStartTime,
  gridHourlyView,
}) {
  const [filterProgram,     setFilterProgram]     = useState("");
  const [filterYear,        setFilterYear]        = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [entries,           setEntries]           = useState([]);
  const [subjects,          setSubjects]          = useState([]);
  const [isFetching,        setIsFetching]        = useState(false);
  const [fetchError,        setFetchError]        = useState(null);

  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;
  const blockedDays     = selectedSection?.blocked_days ?? [];

  function handleSectionChange(id) {
    setSelectedSectionId(id);
    if (!id) {
      setEntries([]);
      setSubjects([]);
      setFetchError(null);
      return;
    }
    setIsFetching(true);
    setFetchError(null);
  }

  useEffect(() => {
    if (!selectedSectionId || !activeTerm?.id) return;
    const sectionId = selectedSectionId;
    const termId    = activeTerm.id;

    Promise.all([
      getEntriesForSection(sectionId, termId),
      getSubjectsForSection(sectionId),
    ])
      .then(([entryData, subjectData]) => {
        if (selectedSectionId === sectionId) {
          setEntries(entryData);
          setSubjects(subjectData);
          setIsFetching(false);
        }
      })
      .catch((err) => {
        if (selectedSectionId === sectionId) {
          setFetchError(err.message ?? "Failed to load schedule.");
          setIsFetching(false);
        }
      });
  }, [selectedSectionId, activeTerm?.id]);

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Reports</span>
          <h1 className={styles.pageTitle}>Section Schedules</h1>
          <p className={styles.pageSubtitle}>
            View the generated timetable for any section in the active term.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                {activeTerm.school_year} · {termSemLabel(activeTerm)}
              </span>
            ) : (
              <span className={styles.metaPill}>No active term</span>
            )}
            <span className={styles.metaPill}>{sections.length} sections</span>
            <span className={styles.metaPill}>{totalEntries} entries</span>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <ScheduleFilterBar
        programs={programs}
        sections={sections}
        filterProgram={filterProgram}
        filterYear={filterYear}
        selectedSectionId={selectedSectionId}
        onFilterProgram={setFilterProgram}
        onFilterYear={setFilterYear}
        onSelectSection={handleSectionChange}
      />

      {/* Content area */}
      {!selectedSectionId ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconBlue}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="4" width="18" height="18" rx="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Select a section to view its timetable</p>
          <p className={styles.emptySub}>
            Filter by department and year level, then tap a section chip to load its schedule.
          </p>
        </div>
      ) : isFetching ? (
        <div className={styles.emptyCard}>
          <div className={styles.loadingWrap}>
            <div className={styles.loadingSpinner} />
            Loading timetable…
          </div>
        </div>
      ) : fetchError ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Failed to load timetable</p>
          <p className={styles.emptySub}>{fetchError}</p>
        </div>
      ) : (
        <>
          <SectionInfoBar
            section={selectedSection}
            entries={entries}
            activeTerm={activeTerm}
          />

          {entries.length === 0 ? (
            <div className={styles.emptyCard}>
              <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <p className={styles.emptyTitle}>No schedule entries yet</p>
              <p className={styles.emptySub}>
                {subjects.length > 0
                  ? "This section has courses but no timetable rows were generated yet."
                  : "No active subjects match this section's curriculum, year level, and semester."}
              </p>
            </div>
          ) : (
            <div className={styles.tableCard}>
              <ScheduleTable
                entries={entries}
                blockedDays={blockedDays}
                dayEndTime={dayEndTime}
                dayStartTime={dayStartTime}
                gridHourlyView={gridHourlyView}
              />
            </div>
          )}

          <CourseTable subjects={subjects} entries={entries} />
        </>
      )}

    </div>
  );
}
