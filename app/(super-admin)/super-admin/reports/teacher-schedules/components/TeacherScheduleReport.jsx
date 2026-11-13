"use client";
import { useState, useEffect, useMemo } from "react";
import styles from "../page.module.css";
import ScheduleTable from "./ScheduleTable";
import TeacherLoadTable from "./TeacherLoadTable";
import { getEntriesForTeacher, getTeacherBreaksForDisplay } from "../actions/reportActions";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

function termSemLabel(t) {
  if (!t) return "—";
  return t.is_summer ? "Summer Term" : (SEMESTER_LABEL[t.semester] ?? `Sem ${t.semester ?? "—"}`);
}

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function TeacherInfoBar({ teacher, entries, activeTerm }) {
  const conflictCount = entries.filter((e) => e.conflict_flag).length;
  const totalMins     = entries.reduce((acc, e) => acc + (e.duration_minutes ?? 0), 0);
  const totalHours    = (totalMins / 60).toFixed(1);
  const depts         = teacher.department_tags ?? [];

  return (
    <div className={styles.teacherInfoBar}>
      <div className={styles.teacherInfoLeft}>
        <span className={styles.teacherNameBadge}>
          {teacher.last_name}, {teacher.first_name}
        </span>
        <div className={styles.teacherMeta}>
          <p className={styles.teacherMetaTitle}>
            {depts.length > 0
              ? depts.map((d) => (
                  <span key={d} className={styles.deptTag} style={{ marginRight: 4 }}>{d}</span>
                ))
              : "—"}
          </p>
          <p className={styles.teacherMetaSub}>
            {teacher.employee_no ? `Emp # ${teacher.employee_no} · ` : ""}
            {activeTerm?.school_year ?? "—"} · {termSemLabel(activeTerm)}
          </p>
        </div>
      </div>
      <div className={styles.teacherInfoStats}>
        <div className={styles.teacherStat}>
          <span className={styles.teacherStatValue}>{entries.length}</span>
          <span className={styles.teacherStatLabel}>Scheduled</span>
        </div>
        <div className={styles.teacherStat}>
          <span className={`${styles.teacherStatValue} ${conflictCount > 0 ? styles.teacherStatValueConflict : ""}`}>
            {conflictCount}
          </span>
          <span className={styles.teacherStatLabel}>Conflicts</span>
        </div>
        <div className={styles.teacherStat}>
          <span className={styles.teacherStatValue}>{totalHours}h</span>
          <span className={styles.teacherStatLabel}>Weekly Hrs</span>
        </div>
      </div>
    </div>
  );
}

export default function TeacherScheduleReport({ activeTerm, teachers, totalEntries, programs = [], dayEndTime, dayStartTime, gridHourlyView }) {
  const [selectedDept,      setSelectedDept]      = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [entries,           setEntries]           = useState([]);
  const [breaks,            setBreaks]            = useState([]);
  const [isFetching,        setIsFetching]        = useState(false);
  const [fetchError,        setFetchError]        = useState(null);

  // Dept chips: DB programs + any orphaned tags in teacher data
  const departments = useMemo(() => {
    const codes = new Set(programs.map((p) => p.code));
    for (const t of teachers) {
      for (const d of (t.department_tags ?? [])) codes.add(d);
    }
    return [...codes].sort();
  }, [programs, teachers]);

  const filteredTeachers = selectedDept
    ? teachers.filter((t) => (t.department_tags ?? []).includes(selectedDept))
    : teachers;

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId) ?? null;

  function handleDeptChange(dept) {
    setSelectedDept(dept);
    setSelectedTeacherId("");
    setEntries([]);
    setFetchError(null);
  }

  function handleTeacherChange(id) {
    setSelectedTeacherId(id);
    setEntries([]);
    setBreaks([]);
    setFetchError(null);
    if (!id) return;
    setIsFetching(true);
  }

  useEffect(() => {
    if (!selectedTeacherId || !activeTerm?.id) return;
    const teacherId = selectedTeacherId;
    const termId    = activeTerm.id;

    Promise.all([
      getEntriesForTeacher(teacherId, termId),
      getTeacherBreaksForDisplay(teacherId, termId),
    ])
      .then(([entryData, breakData]) => {
        if (selectedTeacherId === teacherId) {
          setEntries(entryData);
          setBreaks(breakData);
          setIsFetching(false);
        }
      })
      .catch((err) => {
        if (selectedTeacherId === teacherId) {
          setFetchError(err.message ?? "Failed to load schedule.");
          setIsFetching(false);
        }
      });
  }, [selectedTeacherId, activeTerm?.id]);

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Reports</span>
          <h1 className={styles.pageTitle}>Teacher Schedules</h1>
          <p className={styles.pageSubtitle}>
            View the generated timetable for any teacher in the active term.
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
            <span className={styles.metaPill}>{teachers.length} teachers</span>
            <span className={styles.metaPill}>{totalEntries} entries</span>
          </div>
        </div>
      </div>

      {/* Filter bar: dept dropdown + teacher dropdown */}
      <div className={styles.filterBar}>
        <div className={styles.filterRow}>

          <div className={`${styles.filterSelectWrap} ${selectedDept !== "" ? styles.filterSelectActive : ""}`}>
            <select
              className={styles.filterSelect}
              value={selectedDept}
              onChange={(e) => handleDeptChange(e.target.value)}
              aria-label="Filter by department"
            >
              <option value="">Department</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          <div className={`${styles.filterSelectWrap} ${styles.filterSelectWide} ${selectedTeacherId !== "" ? styles.filterSelectActive : ""}`}>
            <select
              className={styles.filterSelect}
              value={selectedTeacherId}
              onChange={(e) => handleTeacherChange(e.target.value)}
              disabled={filteredTeachers.length === 0}
              aria-label="Select teacher"
            >
              <option value="">
                {filteredTeachers.length === 0 && selectedDept
                  ? "No teachers in this department"
                  : "— Select a teacher —"}
              </option>
              {filteredTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.last_name}, {t.first_name}
                  {t.employee_no ? ` (${t.employee_no})` : ""}
                </option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

        </div>
      </div>

      {/* Content area */}
      {!selectedTeacherId ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconBlue}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Select a teacher to view their timetable</p>
          <p className={styles.emptySub}>
            Filter by department, then pick a teacher from the dropdown to load their schedule.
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
          <TeacherInfoBar
            teacher={selectedTeacher}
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
              <p className={styles.emptyTitle}>No schedule entries for this teacher</p>
              <p className={styles.emptySub}>
                No timetable rows were generated for this teacher in the active term.
              </p>
            </div>
          ) : (
            <div className={styles.tableCard}>
              <ScheduleTable entries={entries} breaks={breaks} dayEndTime={dayEndTime} dayStartTime={dayStartTime} gridHourlyView={gridHourlyView} />
            </div>
          )}

          <TeacherLoadTable entries={entries} />
        </>
      )}

    </div>
  );
}
