"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import ScheduleFilterBar from "./ScheduleFilterBar";
import ScheduleTable from "./ScheduleTable";
import CourseTable from "./CourseTable";
import { getEntriesForSection, getSubjectsForSection } from "../actions/manageActions";

const STEPS = [
  { label: "Setup",     num: 1, state: "done" },
  { label: "Generate",  num: 2, state: "done" },
  { label: "Manage",    num: 3, state: "active" },
  { label: "Conflicts", num: 4, state: "pending" },
  { label: "Publish",   num: 5, state: "pending" },
  { label: "History",   num: 6, state: "pending" },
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

function SectionInfoBar({ section, entries, activeTerm }) {
  const conflictCount = entries.filter((e) => e.conflict_flag).length;
  const totalMinutes  = entries.reduce((acc, e) => acc + (e.duration_minutes ?? 0), 0);
  const totalHours    = (totalMinutes / 60).toFixed(1);
  const saturdayBlocked = section?.saturday_blocked ?? false;

  return (
    <div className={styles.sectionInfoBar}>
      <div className={styles.sectionInfoLeft}>
        <span className={styles.sectionCodeBadge}>{section.section_code}</span>
        <div className={styles.sectionMeta}>
          <p className={styles.sectionMetaTitle}>
            {section.programs?.name ?? section.programs?.code ?? "—"} · Year {section.year_level}
          </p>
          <p className={styles.sectionMetaSub}>
            {activeTerm?.school_year ?? "—"} · Semester {activeTerm?.semester ?? "—"}
          </p>
        </div>
      </div>
      <div className={styles.sectionInfoStats}>
        {saturdayBlocked && (
          <span className={styles.satBlockedBadge}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            Saturday blocked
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

export default function ManagePanel({
  activeTerm,
  programs,
  sections,
  totalEntries,
  totalConflicts,
}) {
  const [filterProgram,     setFilterProgram]     = useState("");
  const [filterYear,        setFilterYear]        = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [entries,           setEntries]           = useState([]);
  const [subjects,          setSubjects]          = useState([]);
  const [isFetching,        setIsFetching]        = useState(false);
  const [fetchError,        setFetchError]        = useState(null);

  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;
  const saturdayBlocked = selectedSection?.saturday_blocked ?? false;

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

  const globalConflictCount = totalConflicts ?? 0;

  return (
    <div className={styles.page}>

      {/* Page header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Manage Schedule</h1>
          <p className={styles.pageSubtitle}>
            Review and verify the generated timetable for each section.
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
            <span className={styles.metaPill}>
              {sections.length} sections
            </span>
            <span className={styles.metaPill}>
              {totalEntries ?? 0} entries
            </span>
            {globalConflictCount > 0 && (
              <span className={`${styles.metaPill}`} style={{ background: "#fef2f2", borderColor: "#fcd5d5", color: "#dc2626" }}>
                {globalConflictCount} conflict{globalConflictCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link href="/super-admin/scheduling/generate" className={styles.btnHeaderBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
            Back to Generate
          </Link>
        </div>
      </div>

      {/* Stepper */}
      <Stepper />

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
            Use the filters above to narrow down by department and year level, then pick a section from the dropdown.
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
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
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
                No entries have been generated for this section. Go back to Generate and run the scheduling engine.
              </p>
              <Link href="/super-admin/scheduling/generate" className={styles.emptyLink}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
                Back to Generate
              </Link>
            </div>
          ) : (
            <>
              <div className={styles.tableCard}>
                <ScheduleTable
                  entries={entries}
                  saturdayBlocked={saturdayBlocked}
                  onEntryClick={null}
                />
              </div>
              <CourseTable subjects={subjects} entries={entries} />
            </>
          )}
        </>
      )}

      {/* Footer */}
      <div className={styles.pageFooter}>
        <Link href="/super-admin/scheduling/generate" className={styles.btnFooterBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
          Back to Generate
        </Link>
        <Link href="/super-admin/scheduling/conflicts" className={styles.btnFooterNext}>
          Proceed to Conflicts
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
        </Link>
      </div>

    </div>
  );
}
