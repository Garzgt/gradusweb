"use client";
import { useState, useMemo, useEffect } from "react";
import AssignmentForm from "./AssignmentForm";
import PreferredRoomPopover from "./PreferredRoomPopover";
import {
  deleteAssignmentAction,
  updateAssignmentAction,
  getSectionsForCoverageAction,
  updateTeacherLoadLimitsAction,
  createOtherTaskAction,
  deleteOtherTaskAction,
} from "../actions/assignmentActions";
import styles from "../page.module.css";

const PAGE_SIZE = 10;
const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };
const YEAR_LABEL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };

function termLabelFor(t) {
  return t.is_summer ? "Summer Term" : SEMESTER_LABEL[t.semester];
}
const EMPLOYMENT_LABEL = { full_time: "Full Time", part_time: "Part Time" };

// 0.5h steps up to 40 (a full week) — a dropdown instead of a free-typed
// number removes the two most common slip-ups with a plain number input:
// a value that doesn't line up with how the rest of the app schedules in
// half-hour blocks, and an accidental multi-digit typo (e.g. "30" meant as
// "3.0").
const TASK_HOUR_OPTIONS = Array.from({ length: 80 }, (_, i) => (i + 1) * 0.5);

function buildPageNums(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  pages.push(1);
  if (current > 3) pages.push("…");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
    pages.push(i);
  }
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

export default function AssignmentList({
  terms, teachers, assignments, subjects, programs, versions,
  initialSections = [], initialSectionsTermId = null, venues = [],
  otherTasks = [],
}) {
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [selectedTermId, setSelectedTermId] = useState(
    () => terms.find((t) => t.is_active)?.id ?? terms[0]?.id ?? ""
  );
  const [focusedTeacherId, setFocusedTeacherId] = useState(null);
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [toast, setToast] = useState(null);
  const [policies, setPolicies] = useState({ maxTeachingHoursFullTime: 34, maxTeachingHoursPartTime: 18 });
  const [showHoursConfig, setShowHoursConfig] = useState(false);
  const [configFullTime, setConfigFullTime] = useState(34);
  const [configPartTime, setConfigPartTime] = useState(18);

  // Sections for the selected term — used only to compute the "N of M
  // sections covered" quota badge. Re-fetched when the term dropdown
  // changes, since coverage is meaningless mixed across terms.
  const [sections, setSections] = useState(initialSections);
  const [sectionsTermId, setSectionsTermId] = useState(initialSectionsTermId);
  const [roomPopover, setRoomPopover] = useState(null); // { assignmentId, subject, rect, currentVenueId }
  const [savingIds, setSavingIds] = useState(new Set());
  const [editingLoadLimits, setEditingLoadLimits] = useState(false);
  const [editHours, setEditHours] = useState("");
  const [editUnits, setEditUnits] = useState("");
  const [savingLoadLimits, setSavingLoadLimits] = useState(false);

  // "Other tasks" — non-subject weekly load, own state kept separate from
  // the subject-assignment equivalents above (showAdd/pendingDelete) so the
  // two forms/delete-spinners can never cross-wire.
  const [showAddTask, setShowAddTask] = useState(false);
  const [taskName, setTaskName] = useState("");
  const [taskHours, setTaskHours] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [taskPendingDelete, setTaskPendingDelete] = useState(null);

  useEffect(() => {
    if (!selectedTermId || selectedTermId === sectionsTermId) return;
    let cancelled = false;
    getSectionsForCoverageAction(selectedTermId).then((rows) => {
      if (!cancelled) {
        setSections(rows);
        setSectionsTermId(selectedTermId);
      }
    });
    return () => { cancelled = true; };
  }, [selectedTermId, sectionsTermId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("gradus_scheduling_policies");
      if (raw) {
        const p = JSON.parse(raw);
        setPolicies({
          maxTeachingHoursFullTime: p.maxTeachingHoursFullTime ?? 34,
          maxTeachingHoursPartTime: p.maxTeachingHoursPartTime ?? 18,
        });
      }
    } catch {}
  }, []);

  // program id → code map
  const programMap = useMemo(() => {
    const m = {};
    for (const p of programs) m[p.id] = p.code;
    return m;
  }, [programs]);

  // subject id → subject map
  const subjectMap = useMemo(() => {
    const m = {};
    for (const s of subjects) m[s.id] = s;
    return m;
  }, [subjects]);

  // venue id → venue map (for showing the current preferred room's name)
  const venueMap = useMemo(() => {
    const m = {};
    for (const v of venues) m[v.id] = v;
    return m;
  }, [venues]);

  // assignments for the selected term
  const termAssignments = useMemo(() => {
    if (!selectedTermId) return [];
    return assignments.filter((a) => a.term_id === selectedTermId);
  }, [assignments, selectedTermId]);

  // teacher id → array of assignment objects (for selected term)
  const teacherAssignmentMap = useMemo(() => {
    const m = {};
    for (const a of termAssignments) {
      if (!m[a.teacher_id]) m[a.teacher_id] = [];
      m[a.teacher_id].push(a);
    }
    return m;
  }, [termAssignments]);

  // Other tasks for the selected term — same shape as termAssignments/
  // teacherAssignmentMap above, kept as its own pair rather than merged into
  // those, since a task has no subject_id to key off of.
  const termOtherTasks = useMemo(() => {
    if (!selectedTermId) return [];
    return otherTasks.filter((t) => t.term_id === selectedTermId);
  }, [otherTasks, selectedTermId]);

  const teacherOtherTasksMap = useMemo(() => {
    const m = {};
    for (const t of termOtherTasks) {
      if (!m[t.teacher_id]) m[t.teacher_id] = [];
      m[t.teacher_id].push(t);
    }
    return m;
  }, [termOtherTasks]);

  function getTeacherOtherTaskHours(teacherId) {
    return (teacherOtherTasksMap[teacherId] ?? []).reduce((sum, t) => sum + Number(t.hours_per_week), 0);
  }

  // filtered teachers for overview
  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (deptFilter && !(t.department_tags ?? []).includes(deptFilter)) return false;
      if (q) {
        const name = `${t.last_name} ${t.first_name} ${t.middle_name ?? ""}`.toLowerCase();
        const emp = (t.employee_no ?? "").toLowerCase();
        if (!name.includes(q) && !emp.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, search, deptFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const pagedTeachers = filteredTeachers.slice(
    (effectivePage - 1) * PAGE_SIZE,
    effectivePage * PAGE_SIZE
  );
  const rangeStart = filteredTeachers.length === 0 ? 0 : (effectivePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(effectivePage * PAGE_SIZE, filteredTeachers.length);

  // detail mode data
  const focusedTeacher = useMemo(
    () => (focusedTeacherId ? teachers.find((t) => t.id === focusedTeacherId) ?? null : null),
    [focusedTeacherId, teachers]
  );
  const focusedAssignments = useMemo(
    () => (focusedTeacherId ? (teacherAssignmentMap[focusedTeacherId] ?? []) : []),
    [focusedTeacherId, teacherAssignmentMap]
  );
  const focusedOtherTasks = useMemo(
    () => (focusedTeacherId ? (teacherOtherTasksMap[focusedTeacherId] ?? []) : []),
    [focusedTeacherId, teacherOtherTasksMap]
  );
  const assignedSubjectIds = useMemo(
    () => new Set(focusedAssignments.map((a) => a.subject_id)),
    [focusedAssignments]
  );

  const availableSubjects = useMemo(() => {
    if (!focusedTeacher) return [];
    return subjects.filter((s) => !assignedSubjectIds.has(s.id));
  }, [focusedTeacher, subjects, assignedSubjectIds]);

  // ── Section-quota coverage (§5.5) — computed from ALL teachers' assignments
  // for this term, not just the one currently in focus, since coverage is a
  // subject-level fact regardless of which teacher's row you're looking at.

  // subjectId -> count of active sections this term whose curriculum/year/sem
  // matches the subject — same matching rule the engine uses to decide which
  // sections need which subjects.
  const sectionsNeedingBySubject = useMemo(() => {
    const m = new Map();
    for (const subj of subjects) {
      const count = sections.filter(
        (s) =>
          s.curriculum_version_id === subj.curriculum_version_id &&
          s.year_level === subj.year_level &&
          s.semester === subj.semester
      ).length;
      m.set(subj.id, count);
    }
    return m;
  }, [subjects, sections]);

  const quotaSumBySubject = useMemo(() => {
    const m = new Map();
    for (const a of termAssignments) {
      if (a.max_sections == null) continue;
      m.set(a.subject_id, (m.get(a.subject_id) || 0) + Number(a.max_sections));
    }
    return m;
  }, [termAssignments]);

  const teacherCountBySubject = useMemo(() => {
    const m = new Map();
    for (const a of termAssignments) {
      if (!m.has(a.subject_id)) m.set(a.subject_id, new Set());
      m.get(a.subject_id).add(a.teacher_id);
    }
    return m;
  }, [termAssignments]);

  function renderCoverageBadge(subjectId) {
    const anyQuotaSet = quotaSumBySubject.has(subjectId);
    if (!anyQuotaSet) return null;

    const teacherCount = teacherCountBySubject.get(subjectId)?.size ?? 0;
    if (teacherCount <= 1) {
      return (
        <span className={`${styles.coverageBadge} ${styles.coverageBadgeWarn}`} title="Only one teacher is assigned to this subject — the quota can't limit placement since there's no one else to give a section to. They'll be tried for every section that needs it regardless.">
          Only teacher — quota has no effect
        </span>
      );
    }

    const needed = sectionsNeedingBySubject.get(subjectId) ?? 0;
    const covered = quotaSumBySubject.get(subjectId) ?? 0;
    if (needed > 0 && covered > needed) {
      return (
        <span className={`${styles.coverageBadge} ${styles.coverageBadgeWarn}`} title="Combined quotas add up to more sections than actually need this subject.">
          Over-allocated — {covered} of {needed}
        </span>
      );
    }
    const ok = needed > 0 && covered >= needed;
    return (
      <span className={`${styles.coverageBadge} ${ok ? styles.coverageBadgeOk : styles.coverageBadgeWarn}`}>
        {ok ? `Fully covered — ${covered} of ${needed}` : `Covers ${covered} of ${needed} sections`}
      </span>
    );
  }

  // ── Max Sections stepper ─────────────────────────────────────────────────

  // What this subject's combined quota would be if `assignment` alone changed
  // to `candidateValue` — used both to decide whether a step is allowed and
  // to disable the ▲ button before the admin can even try it.
  function projectedQuotaSum(assignment, candidateValue) {
    const currentSum = quotaSumBySubject.get(assignment.subject_id) ?? 0;
    const priorContribution = assignment.max_sections ?? 0;
    return currentSum - priorContribution + candidateValue;
  }

  function isQuotaAtCeiling(assignment) {
    const needed = sectionsNeedingBySubject.get(assignment.subject_id) ?? 0;
    if (needed <= 0) return false;
    return projectedQuotaSum(assignment, (assignment.max_sections ?? 0) + 1) > needed;
  }

  async function handleQuotaStep(assignment, delta) {
    const current = assignment.max_sections ?? null;
    let nextValue;
    if (delta > 0) {
      nextValue = (current ?? 0) + 1;
      const needed = sectionsNeedingBySubject.get(assignment.subject_id) ?? 0;
      if (needed > 0 && projectedQuotaSum(assignment, nextValue) > needed) return; // at ceiling — button should already be disabled
    } else {
      if (current == null) return; // already uncapped, nothing lower
      nextValue = current - 1 > 0 ? current - 1 : null; // below 1 clears the cap
    }

    setSavingIds((prev) => new Set(prev).add(assignment.id));
    const result = await updateAssignmentAction(assignment.id, { max_sections: nextValue });
    setSavingIds((prev) => { const n = new Set(prev); n.delete(assignment.id); return n; });
    if (!result.success) {
      setToast({ message: result.message || "Failed to update max sections.", type: "error" });
    }
  }

  function openRoomPopover(assignment, subject, event) {
    const rect = event.currentTarget.getBoundingClientRect();
    setRoomPopover({
      assignmentId: assignment.id,
      subject,
      rect,
      currentVenueId: assignment.preferred_venue_id ?? null,
    });
  }

  async function saveRoomPreference(venueId) {
    if (!roomPopover) return;
    const assignmentId = roomPopover.assignmentId;
    setRoomPopover(null);
    setSavingIds((prev) => new Set(prev).add(assignmentId));
    const result = await updateAssignmentAction(assignmentId, { preferred_venue_id: venueId });
    setSavingIds((prev) => { const n = new Set(prev); n.delete(assignmentId); return n; });
    if (!result.success) {
      setToast({ message: result.message || "Failed to update preferred room.", type: "error" });
    }
  }

  function startEditLoadLimits() {
    if (!focusedTeacher) return;
    setEditHours(focusedTeacher.max_teaching_hours != null ? String(focusedTeacher.max_teaching_hours) : "");
    setEditUnits(String(focusedTeacher.max_load_units));
    setEditingLoadLimits(true);
  }

  function cancelEditLoadLimits() {
    setEditingLoadLimits(false);
  }

  async function saveLoadLimits() {
    if (!focusedTeacher) return;

    const unitsNum = Number(editUnits);
    if (!Number.isFinite(unitsNum) || unitsNum <= 0 || unitsNum > 99) {
      setToast({ message: "Max load units must be between 1 and 99.", type: "error" });
      return;
    }

    let hoursNum = null;
    if (editHours.trim() !== "") {
      hoursNum = Number(editHours);
      if (!Number.isFinite(hoursNum) || hoursNum <= 0 || hoursNum > 80) {
        setToast({ message: "Max teaching hours must be between 1 and 80, or blank for the default.", type: "error" });
        return;
      }
    }

    setSavingLoadLimits(true);
    const result = await updateTeacherLoadLimitsAction(focusedTeacher.id, {
      max_teaching_hours: hoursNum,
      max_load_units: unitsNum,
    });
    setSavingLoadLimits(false);

    if (result.success) {
      setEditingLoadLimits(false);
      setToast({ message: "Load limits updated.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to update load limits.", type: "error" });
    }
  }

  // Dept chips: DB programs + any orphaned tags in teacher data
  const deptCodes = useMemo(() => {
    const codes = new Set(programs.map((p) => p.code));
    for (const t of teachers) {
      for (const d of (t.department_tags ?? [])) codes.add(d);
    }
    return [...codes].sort();
  }, [programs, teachers]);

  const selectedTerm = terms.find((t) => t.id === selectedTermId) ?? null;

  function teachingHoursForSubject(subj) {
    if (!subj) return 0;
    return (subj.lec_units ?? 0) + (subj.lab_units ?? 0) * 3;
  }

  // How many sections this one assignment really represents: the quota if
  // one's set, otherwise the teacher is uncapped and can be tried for every
  // section currently needing the subject (same rule as the coverage badge).
  function effectiveSectionsForAssignment(a) {
    if (a.max_sections != null) return Number(a.max_sections);
    return sectionsNeedingBySubject.get(a.subject_id) ?? 0;
  }

  function assignmentTeachingHours(a) {
    return teachingHoursForSubject(subjectMap[a.subject_id]) * effectiveSectionsForAssignment(a);
  }

  function getTeacherTeachingHours(teacherId) {
    const ta = teacherAssignmentMap[teacherId] ?? [];
    return ta.reduce((sum, a) => sum + assignmentTeachingHours(a), 0);
  }

  // Per-teacher override (teachers.max_teaching_hours) wins when set; otherwise
  // falls back to the employment-type default from the gear-icon policy.
  function getTeachingHoursLimit(teacher) {
    if (teacher.max_teaching_hours != null) return Number(teacher.max_teaching_hours);
    return teacher.employment_type === "full_time"
      ? policies.maxTeachingHoursFullTime
      : policies.maxTeachingHoursPartTime;
  }

  // Subject-derived hours plus other-task hours — both count against the
  // same weekly cap (see the Add Task modal's own note on this).
  const focusedTeachingHours = focusedTeacher
    ? getTeacherTeachingHours(focusedTeacher.id) + getTeacherOtherTaskHours(focusedTeacher.id)
    : 0;
  const focusedLimit = focusedTeacher ? getTeachingHoursLimit(focusedTeacher) : policies.maxTeachingHoursFullTime;
  const focusedCreditUnits = focusedTeacher
    ? (teacherAssignmentMap[focusedTeacher.id] ?? []).reduce(
        (sum, a) => sum + (subjectMap[a.subject_id]?.credit_units ?? 0), 0
      )
    : 0;
  const focusedAtLimit =
    focusedTeachingHours >= focusedLimit ||
    (focusedTeacher && focusedCreditUnits >= (focusedTeacher.max_load_units ?? Infinity));

  function teacherDisplayName(t) {
    return `${t.last_name}, ${t.first_name}${t.middle_name ? " " + t.middle_name[0] + "." : ""}`;
  }

  async function handleDelete(id) {
    setPendingDelete(id);
    const result = await deleteAssignmentAction(id);
    setPendingDelete(null);
    if (result.success) {
      setToast({ message: "Assignment removed.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to remove.", type: "error" });
    }
  }

  // ── Other tasks ──────────────────────────────────────────────────────────
  function openAddTask() {
    setTaskName("");
    setTaskHours("");
    setShowAddTask(true);
  }

  function closeAddTask() {
    setShowAddTask(false);
  }

  async function saveNewTask() {
    if (!focusedTeacher || !selectedTerm) return;

    const name = taskName.trim();
    if (!name) {
      setToast({ message: "Task name is required.", type: "error" });
      return;
    }
    const hrs = Number(taskHours);
    if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 80) {
      setToast({ message: "Hours per week must be between 0 and 80.", type: "error" });
      return;
    }

    setSavingTask(true);
    const result = await createOtherTaskAction({
      teacher_id: focusedTeacher.id,
      term_id: selectedTerm.id,
      task_name: name,
      hours_per_week: hrs,
    });
    setSavingTask(false);

    if (result.success) {
      setShowAddTask(false);
      setToast({ message: "Task added.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to add task.", type: "error" });
    }
  }

  async function handleDeleteTask(id) {
    setTaskPendingDelete(id);
    const result = await deleteOtherTaskAction(id);
    setTaskPendingDelete(null);
    if (result.success) {
      setToast({ message: "Task removed.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to remove.", type: "error" });
    }
  }

  function openHoursConfig() {
    setConfigFullTime(policies.maxTeachingHoursFullTime);
    setConfigPartTime(policies.maxTeachingHoursPartTime);
    setShowHoursConfig(true);
  }

  function saveHoursConfig() {
    const updated = {
      maxTeachingHoursFullTime: configFullTime,
      maxTeachingHoursPartTime: configPartTime,
    };
    setPolicies(updated);
    try {
      const raw = localStorage.getItem("gradus_scheduling_policies");
      const existing = raw ? JSON.parse(raw) : {};
      localStorage.setItem("gradus_scheduling_policies", JSON.stringify({ ...existing, ...updated }));
    } catch {}
    setShowHoursConfig(false);
    setToast({ message: "Teaching hour limits updated.", type: "success" });
  }

  function handleManage(teacherId) {
    setFocusedTeacherId(teacherId);
    setShowAdd(false);
    setEditingLoadLimits(false);
    setShowAddTask(false);
  }

  function handleBack() {
    setFocusedTeacherId(null);
    setShowAdd(false);
    setEditingLoadLimits(false);
    setShowAddTask(false);
  }

  const hasFilters = search !== "" || deptFilter !== "";
  const termLabel = selectedTerm
    ? `${selectedTerm.school_year} — ${termLabelFor(selectedTerm)}`
    : "—";

  // assigned count for the overview (across all teachers / active term)
  const totalAssigned = termAssignments.length;

  return (
    <>
      {/* Toast */}
      {toast && (
        <div
          className={`${styles.toast} ${
            toast.type === "success" ? styles.toastSuccess : styles.toastError
          }`}
          role="status"
          aria-live="polite"
        >
          <span
            className={`${styles.toastIconWrap} ${
              toast.type === "success" ? styles.toastIconWrapSuccess : styles.toastIconWrapError
            }`}
          >
            {toast.type === "success" ? <ToastCheckIcon /> : <ToastAlertIcon />}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => setToast(null)} aria-label="Dismiss">
            <ToastCloseIcon />
          </button>
        </div>
      )}

      {/* ── DETAIL MODE ──────────────────────────────── */}
      {focusedTeacher ? (
        <>
          {/* Detail bar */}
          <div className={styles.detailBar}>
            <button className={styles.backBtn} onClick={handleBack} aria-label="Back to all teachers">
              <ChevronLeftIcon />
              <span>All Teachers</span>
            </button>
            <div className={styles.detailBarInfo}>
              <span className={styles.detailTeacherName}>{teacherDisplayName(focusedTeacher)}</span>
              {focusedTeacher.employee_no && (
                <span className={styles.detailEmpNo}>{focusedTeacher.employee_no}</span>
              )}
              <span className={styles.detailTermPill}>{termLabel}</span>
            </div>
            <div className={styles.detailSpacer} />
            <div className={styles.detailActions}>
              <button
                className={styles.btnPrimary}
                onClick={() => setShowAdd(true)}
                disabled={availableSubjects.length === 0 || focusedAtLimit}
                title={
                  focusedAtLimit
                    ? `Teacher has reached the ${focusedLimit}-hour weekly load limit`
                    : availableSubjects.length === 0
                    ? "All active subjects are already assigned for this term"
                    : ""
                }
              >
                + Add Subject
              </button>
            </div>
          </div>

          {/* Load summary card — shown once there's ANY load to summarize,
              subjects or other tasks, not just subjects, since a teacher
              could have only one of the two. */}
          {(focusedAssignments.length > 0 || focusedOtherTasks.length > 0) && (
            <div className={styles.loadSummaryCard}>
              {editingLoadLimits ? (
                <div className={styles.loadEditActions}>
                  <button
                    type="button"
                    className={styles.loadEditCancelBtn}
                    onClick={cancelEditLoadLimits}
                    disabled={savingLoadLimits}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.loadEditSaveBtn}
                    onClick={saveLoadLimits}
                    disabled={savingLoadLimits}
                  >
                    {savingLoadLimits ? "Saving…" : "Save"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.loadEditBtn}
                  onClick={startEditLoadLimits}
                  title="Edit this teacher's hour and unit limits"
                >
                  <PencilIcon />
                  Edit Limits
                </button>
              )}

              <div className={styles.loadSummaryRow}>
                <div className={styles.loadSummaryBlock}>
                  <span className={styles.loadSummaryLabel}>
                    Weekly Load
                    {!editingLoadLimits && focusedTeacher.max_teaching_hours != null && (
                      <span title="This teacher has a custom hour limit"> (custom)</span>
                    )}
                  </span>
                  {editingLoadLimits ? (
                    <div className={styles.loadEditRow}>
                      <span className={styles.loadSummaryValue}>{focusedTeachingHours}</span>
                      <span className={styles.loadSummaryMax}>/</span>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        className={styles.loadEditInput}
                        placeholder={focusedTeacher.employment_type === "full_time" ? "34" : "18"}
                        value={editHours}
                        onChange={(e) => setEditHours(e.target.value)}
                        disabled={savingLoadLimits}
                      />
                      <span className={styles.loadSummaryMax}>hrs</span>
                    </div>
                  ) : (
                    <span className={styles.loadSummaryValue}>
                      {focusedTeachingHours}
                      <span className={styles.loadSummaryMax}> / {focusedLimit} hrs</span>
                    </span>
                  )}
                  <div className={styles.loadBarTrack}>
                    <div
                      className={`${styles.loadBarFill} ${
                        focusedTeachingHours >= focusedLimit
                          ? styles.loadBarFull
                          : focusedTeachingHours / focusedLimit >= 0.8
                          ? styles.loadBarHigh
                          : styles.loadBarOk
                      }`}
                      style={{ width: `${Math.min(100, (focusedTeachingHours / focusedLimit) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className={styles.loadSummaryDivider} />
                <div className={styles.loadSummaryBlock}>
                  <span className={styles.loadSummaryLabel}>Credit Units</span>
                  {editingLoadLimits ? (
                    <div className={styles.loadEditRow}>
                      <span className={styles.loadSummaryValue}>{focusedCreditUnits.toFixed(1)}</span>
                      <span className={styles.loadSummaryMax}>/</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        className={styles.loadEditInput}
                        value={editUnits}
                        onChange={(e) => setEditUnits(e.target.value)}
                        disabled={savingLoadLimits}
                      />
                      <span className={styles.loadSummaryMax}>units</span>
                    </div>
                  ) : (
                    <span className={styles.loadSummaryValue}>
                      {focusedCreditUnits.toFixed(1)}
                      <span className={styles.loadSummaryMax}> / {focusedTeacher.max_load_units} units</span>
                    </span>
                  )}
                  <div className={styles.loadBarTrack}>
                    <div
                      className={`${styles.loadBarFill} ${
                        focusedCreditUnits >= focusedTeacher.max_load_units
                          ? styles.loadBarFull
                          : focusedCreditUnits / focusedTeacher.max_load_units >= 0.8
                          ? styles.loadBarHigh
                          : styles.loadBarOk
                      }`}
                      style={{ width: `${Math.min(100, (focusedCreditUnits / focusedTeacher.max_load_units) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Assigned subjects table */}
          {focusedAssignments.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}><BookIcon /></span>
              <h2 className={styles.emptyTitle}>No subjects assigned</h2>
              <p className={styles.emptyBody}>
                Assign subjects to this teacher for the {termLabel} term.
              </p>
              <button
                className={styles.btnPrimary}
                onClick={() => setShowAdd(true)}
                disabled={availableSubjects.length === 0 || focusedAtLimit}
              >
                Add Subject
              </button>
            </div>
          ) : (
            <div className={styles.tableCard}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Subject Code</th>
                    <th>Title</th>
                    <th>Year / Sem</th>
                    <th>Department</th>
                    <th style={{ textAlign: "center" }}>Units</th>
                    <th>Max Sections</th>
                    <th>Preferred Room</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {focusedAssignments.map((a) => {
                    const subj = subjectMap[a.subject_id];
                    if (!subj) return null;
                    const dept = programMap[subj.program_id] ?? "—";
                    const isSaving = savingIds.has(a.id);
                    const preferredVenue = a.preferred_venue_id ? venueMap[a.preferred_venue_id] : null;
                    return (
                      <tr key={a.id}>
                        <td>
                          <span className={styles.subjectCodeMono}>{subj.subject_code}</span>
                        </td>
                        <td>
                          <span className={styles.subjectTitle}>{subj.title}</span>
                        </td>
                        <td>
                          <span className={styles.yearSemLabel}>
                            {YEAR_LABEL[subj.year_level]} Year · {SEMESTER_LABEL[subj.semester]}
                          </span>
                        </td>
                        <td>
                          <span className={styles.deptBadge}>{dept}</span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span className={styles.unitsBadge}>{subj.credit_units}</span>
                        </td>
                        <td>
                          <div className={styles.quotaCell}>
                            <div
                              className={`${styles.quotaInputWrap} ${a.max_sections == null ? styles.quotaInputWrapEmpty : ""} ${isSaving ? styles.quotaInputWrapSaving : ""}`}
                              title="How many sections of this subject this teacher should teach — a soft cap, the engine can exceed it rather than leave a section unscheduled"
                            >
                              <span className={styles.quotaValue}>{a.max_sections ?? "No cap"}</span>
                              {a.max_sections != null && (
                                <span className={styles.quotaUnit}>
                                  {Number(a.max_sections) === 1 ? "section" : "sections"}
                                </span>
                              )}
                              <div className={styles.quotaStepper}>
                                <button
                                  type="button"
                                  className={styles.quotaStepBtn}
                                  onClick={() => handleQuotaStep(a, 1)}
                                  disabled={isSaving || isQuotaAtCeiling(a)}
                                  title={isQuotaAtCeiling(a) ? "Already at the max — no more sections need this subject" : "Add a section"}
                                >
                                  <StepperArrowIcon direction="up" />
                                </button>
                                <button
                                  type="button"
                                  className={styles.quotaStepBtn}
                                  onClick={() => handleQuotaStep(a, -1)}
                                  disabled={isSaving || a.max_sections == null}
                                  title="Remove a section"
                                >
                                  <StepperArrowIcon direction="down" />
                                </button>
                              </div>
                            </div>
                            {isSaving ? <span className={styles.quotaSaving}>Saving…</span> : renderCoverageBadge(a.subject_id)}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`${styles.roomBtn} ${!preferredVenue ? styles.roomBtnEmpty : ""}`}
                            onClick={(e) => openRoomPopover(a, subj, e)}
                            disabled={isSaving}
                            title={preferredVenue ? `${preferredVenue.name} — tried first, falls back automatically if busy` : "No preference — click to set one"}
                          >
                            <DoorIcon />
                            <span className={styles.roomBtnText}>{preferredVenue ? preferredVenue.name : "Any room"}</span>
                          </button>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                            onClick={() => handleDelete(a.id)}
                            disabled={pendingDelete === a.id}
                            title="Remove assignment"
                          >
                            <TrashIcon />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Other tasks — non-subject weekly load, always shown in detail
              mode (unlike the subjects table/empty-state split above) so
              it's discoverable even for a teacher with zero subjects. */}
          <div className={styles.otherTasksCard}>
            <div className={styles.otherTasksHeader}>
              <div>
                <p className={styles.otherTasksTitle}>Other Tasks</p>
                <p className={styles.otherTasksSub}>Non-subject weekly load — counts toward Weekly Load above.</p>
              </div>
              <button
                type="button"
                className={styles.btnManage}
                onClick={openAddTask}
                disabled={focusedAtLimit}
                title={focusedAtLimit ? `Teacher has reached the ${focusedLimit}-hour weekly load limit` : ""}
              >
                + Add Task
              </button>
            </div>

            {focusedOtherTasks.length === 0 ? (
              <p className={styles.otherTasksEmptyText}>No other tasks added for this term.</p>
            ) : (
              <div className={styles.otherTasksList}>
                {focusedOtherTasks.map((t) => (
                  <div key={t.id} className={styles.otherTaskRow}>
                    <span className={styles.otherTaskName}>{t.task_name}</span>
                    <span className={styles.otherTaskHours}>{t.hours_per_week} hrs/wk</span>
                    <button
                      className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                      onClick={() => handleDeleteTask(t.id)}
                      disabled={taskPendingDelete === t.id}
                      title="Remove task"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add task modal — same compact-popup shell as the Teaching Hours
              config popup below (hoursConfig*), new vertical field layout
              (taskFormField/taskNameInput) since a free-text name needs a
              full-width input, unlike that popup's fixed-width number pairs. */}
          {showAddTask && selectedTerm && (
            <div
              className={styles.hoursConfigOverlay}
              onClick={(e) => e.target === e.currentTarget && closeAddTask()}
            >
              <div className={styles.hoursConfigPanel}>
                <div className={styles.hoursConfigHeader}>
                  <div className={styles.hoursConfigHeaderLeft}>
                    <div className={styles.hoursConfigIcon}>
                      <TaskIcon />
                    </div>
                    <div>
                      <p className={styles.hoursConfigTitle}>Add Other Task</p>
                      <p className={styles.hoursConfigSub}>Non-subject load for {teacherDisplayName(focusedTeacher)}</p>
                    </div>
                  </div>
                  <button
                    className={styles.hoursConfigClose}
                    onClick={closeAddTask}
                    aria-label="Close"
                    disabled={savingTask}
                  >
                    <ClearIcon />
                  </button>
                </div>
                <div className={styles.hoursConfigBody}>
                  <div className={styles.taskFormField}>
                    <label className={styles.hoursConfigLabel} htmlFor="task-name-input">Task Name</label>
                    <input
                      id="task-name-input"
                      type="text"
                      className={styles.taskNameInput}
                      placeholder="e.g. Research Load, Committee Work"
                      value={taskName}
                      onChange={(e) => setTaskName(e.target.value)}
                      disabled={savingTask}
                      autoFocus
                    />
                  </div>
                  <div className={styles.taskFormField}>
                    <label className={styles.hoursConfigLabel} htmlFor="task-hours-input">Hours per Week</label>
                    <div className={styles.taskHoursSelectWrap}>
                      <select
                        id="task-hours-input"
                        className={styles.taskHoursSelect}
                        value={taskHours}
                        onChange={(e) => setTaskHours(e.target.value)}
                        disabled={savingTask}
                      >
                        <option value="">Select hours…</option>
                        {TASK_HOUR_OPTIONS.map((h) => (
                          <option key={h} value={h}>{h} hrs / week</option>
                        ))}
                      </select>
                      <span className={styles.taskHoursSelectIcon}><ChevronDownIcon /></span>
                    </div>
                  </div>
                </div>
                <div className={styles.hoursConfigFooter}>
                  <button className={styles.btnCancel} onClick={closeAddTask} disabled={savingTask}>
                    Cancel
                  </button>
                  <button className={styles.btnPrimary} onClick={saveNewTask} disabled={savingTask}>
                    {savingTask ? "Adding…" : "Add Task"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Add subject modal */}
          {showAdd && selectedTerm && (
            <AssignmentForm
              teacher={focusedTeacher}
              term={selectedTerm}
              availableSubjects={availableSubjects}
              programMap={programMap}
              versions={versions ?? []}
              usedTeachingHours={focusedTeachingHours}
              maxTeachingHours={focusedLimit}
              usedCreditUnits={focusedCreditUnits}
              maxCreditUnits={focusedTeacher.max_load_units}
              onSuccess={(msg) => {
                setShowAdd(false);
                setToast({ message: msg || "Subject assigned.", type: "success" });
              }}
              onCancel={() => setShowAdd(false)}
              onError={(msg) => {
                setShowAdd(false);
                setToast({ message: msg || "Failed to assign.", type: "error" });
              }}
            />
          )}

          <PreferredRoomPopover
            state={roomPopover}
            venues={venues}
            onSelect={(venue) => saveRoomPreference(venue.id)}
            onClear={() => saveRoomPreference(null)}
            onClose={() => setRoomPopover(null)}
          />
        </>
      ) : (
        <>
          {/* ── OVERVIEW MODE ────────────────────────────── */}
          <section className={styles.pageHeader}>
            <div className={styles.pageHeaderLeft}>
              <span className={styles.pageEyebrow}>Scheduling</span>
              <h1 className={styles.pageTitle}>Subject Assignments</h1>
              <p className={styles.pageSubtitle}>
                Assign subjects to teachers per academic term. Monitor load limits.
              </p>
              <div className={styles.metaRow}>
                <span className={styles.metaPill}>{teachers.length} teachers</span>
                {selectedTermId && (
                  <span className={styles.metaPill}>{totalAssigned} assignments this term</span>
                )}
              </div>
            </div>
          </section>

          {/* Filter bar */}
          <div className={styles.filterBar}>
            <div className={styles.filterRow}>
              {/* Search */}
              <div className={styles.filterSearchWrap}>
                <SearchIcon />
                <input
                  className={styles.filterSearch}
                  type="text"
                  placeholder="Search by teacher name or employee no…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                />
                {search && (
                  <button
                    className={styles.filterSearchClear}
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                  >
                    <ClearIcon />
                  </button>
                )}
              </div>

              {/* Department */}
              <div className={`${styles.filterSelectWrap} ${deptFilter !== "" ? styles.filterSelectActive : ""}`}>
                <select
                  className={styles.filterSelect}
                  value={deptFilter}
                  onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
                  aria-label="Filter by department"
                >
                  <option value="">Department</option>
                  {deptCodes.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
              </div>

              {/* Term */}
              <div className={`${styles.filterSelectWrap} ${styles.filterSelectWide}`}>
                <select
                  className={styles.filterSelect}
                  value={selectedTermId}
                  onChange={(e) => setSelectedTermId(e.target.value)}
                  aria-label="Select term"
                >
                  <option value="">— Select Term —</option>
                  {terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.school_year} — {termLabelFor(t)}{t.is_active ? " (Active)" : ""}
                    </option>
                  ))}
                </select>
                <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
              </div>

              {/* Teaching hours settings */}
              <button
                className={`${styles.hoursConfigBtn} ${showHoursConfig ? styles.hoursConfigBtnActive : ""}`}
                onClick={openHoursConfig}
                title="Configure teaching hour limits"
                aria-label="Teaching hours settings"
              >
                <GearIcon />
              </button>
            </div>
          </div>

          {/* Teaching hours config popup */}
          {showHoursConfig && (
            <div
              className={styles.hoursConfigOverlay}
              onClick={(e) => e.target === e.currentTarget && setShowHoursConfig(false)}
            >
              <div className={styles.hoursConfigPanel}>
                <div className={styles.hoursConfigHeader}>
                  <div className={styles.hoursConfigHeaderLeft}>
                    <div className={styles.hoursConfigIcon}>
                      <ClockIcon />
                    </div>
                    <div>
                      <p className={styles.hoursConfigTitle}>Teaching Hour Limits</p>
                      <p className={styles.hoursConfigSub}>Max weekly teaching hours per employment type</p>
                    </div>
                  </div>
                  <button
                    className={styles.hoursConfigClose}
                    onClick={() => setShowHoursConfig(false)}
                    aria-label="Close"
                  >
                    <ClearIcon />
                  </button>
                </div>
                <div className={styles.hoursConfigBody}>
                  <div className={styles.hoursConfigField}>
                    <label className={styles.hoursConfigLabel}>Full-Time Teachers</label>
                    <div className={styles.hoursConfigInputWrap}>
                      <input
                        type="number"
                        className={styles.hoursConfigInput}
                        min={1}
                        max={60}
                        value={configFullTime}
                        onChange={(e) => setConfigFullTime(Number(e.target.value))}
                      />
                      <span className={styles.hoursConfigUnit}>hrs / week</span>
                    </div>
                  </div>
                  <div className={styles.hoursConfigField}>
                    <label className={styles.hoursConfigLabel}>Part-Time Teachers</label>
                    <div className={styles.hoursConfigInputWrap}>
                      <input
                        type="number"
                        className={styles.hoursConfigInput}
                        min={1}
                        max={60}
                        value={configPartTime}
                        onChange={(e) => setConfigPartTime(Number(e.target.value))}
                      />
                      <span className={styles.hoursConfigUnit}>hrs / week</span>
                    </div>
                  </div>
                </div>
                <div className={styles.hoursConfigFooter}>
                  <button className={styles.btnCancel} onClick={() => setShowHoursConfig(false)}>
                    Cancel
                  </button>
                  <button className={styles.btnPrimary} onClick={saveHoursConfig}>
                    Save Limits
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* No term selected prompt */}
          {!selectedTermId ? (
            <div className={styles.noTermBanner}>
              <span className={styles.noTermIcon}><CalendarIcon /></span>
              <p className={styles.noTermText}>Select an academic term above to view subject assignments.</p>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}><UserIcon /></span>
              <h2 className={styles.emptyTitle}>
                {teachers.length === 0 ? "No teachers yet" : "No teachers match your filters"}
              </h2>
              <p className={styles.emptyBody}>
                {teachers.length === 0
                  ? "Add teachers first to start assigning subjects."
                  : "Try adjusting your search or department filter."}
              </p>
            </div>
          ) : (
            <div className={styles.tableCard}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Employment</th>
                    <th>Departments</th>
                    <th style={{ textAlign: "center" }}>Assigned</th>
                    <th>Load</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedTeachers.map((teacher) => {
                    const displayName = teacherDisplayName(teacher);
                    const ta = teacherAssignmentMap[teacher.id] ?? [];
                    // + other-task hours, same as focusedTeachingHours in
                    // detail mode — keeps this row's Hrs figure consistent
                    // with what "Manage" shows for the same teacher.
                    const usedHrs = ta.reduce((sum, a) => sum + assignmentTeachingHours(a), 0) + getTeacherOtherTaskHours(teacher.id);
                    const usedUnits = ta.reduce(
                      (sum, a) => sum + (subjectMap[a.subject_id]?.credit_units ?? 0),
                      0
                    );
                    const limitHrs = getTeachingHoursLimit(teacher);
                    const maxUnits = teacher.max_load_units;
                    const hrsPct = limitHrs > 0 ? Math.min(100, (usedHrs / limitHrs) * 100) : 0;
                    const unitsPct = maxUnits > 0 ? Math.min(100, (usedUnits / maxUnits) * 100) : 0;
                    const hrsClass =
                      hrsPct >= 100 ? styles.loadBarFull : hrsPct >= 80 ? styles.loadBarHigh : styles.loadBarOk;
                    const unitsClass =
                      unitsPct >= 100 ? styles.loadBarFull : unitsPct >= 80 ? styles.loadBarHigh : styles.loadBarOk;

                    return (
                      <tr key={teacher.id}>
                        <td>
                          <span className={styles.teacherName}>{displayName}</span>
                          {teacher.employee_no && (
                            <div className={styles.employeeNo}>{teacher.employee_no}</div>
                          )}
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${
                              teacher.employment_type === "full_time"
                                ? styles.badgeFullTime
                                : styles.badgePartTime
                            }`}
                          >
                            {EMPLOYMENT_LABEL[teacher.employment_type] ?? teacher.employment_type}
                          </span>
                        </td>
                        <td>
                          {(teacher.department_tags ?? []).length > 0 ? (
                            <span className={styles.deptTagsCell}>
                              {(teacher.department_tags ?? []).map((d) => (
                                <span key={d} className={styles.deptBadge}>{d}</span>
                              ))}
                            </span>
                          ) : (
                            <span className={styles.dashCell}>—</span>
                          )}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {ta.length > 0 ? (
                            <span className={styles.assignedCountBadge}>{ta.length}</span>
                          ) : (
                            <span className={styles.dashCell}>—</span>
                          )}
                        </td>
                        <td>
                          <div className={styles.loadDual}>
                            <div className={styles.loadDualRow}>
                              <span className={styles.loadDualLabel}>Hrs</span>
                              <div className={styles.loadTrack}>
                                <div className={`${styles.loadFill} ${hrsClass}`} style={{ width: `${hrsPct}%` }} />
                              </div>
                              <span className={styles.loadDualValue}>{usedHrs}/{limitHrs}</span>
                            </div>
                            <div className={styles.loadDualRow}>
                              <span className={styles.loadDualLabel}>Units</span>
                              <div className={styles.loadTrack}>
                                <div className={`${styles.loadFill} ${unitsClass}`} style={{ width: `${unitsPct}%` }} />
                              </div>
                              <span className={styles.loadDualValue}>{usedUnits.toFixed(1)}/{maxUnits}</span>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            className={styles.btnManage}
                            onClick={() => handleManage(teacher.id)}
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {selectedTermId && filteredTeachers.length > PAGE_SIZE && (
            <div className={styles.pagination}>
              <span className={styles.paginationInfo}>
                Showing {rangeStart}–{rangeEnd} of {filteredTeachers.length} teachers
              </span>
              <div className={styles.paginationControls}>
                <button
                  className={styles.pageBtn}
                  onClick={() => setPage(Math.max(1, effectivePage - 1))}
                  disabled={effectivePage === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeftIcon />
                </button>
                {buildPageNums(effectivePage, totalPages).map((item, i) =>
                  item === "…" ? (
                    <span key={`ell-${i}`} className={styles.pageEllipsis}>…</span>
                  ) : (
                    <button
                      key={item}
                      className={`${styles.pageBtn} ${item === effectivePage ? styles.pageBtnActive : ""}`}
                      onClick={() => setPage(item)}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  className={styles.pageBtn}
                  onClick={() => setPage(Math.min(totalPages, effectivePage + 1))}
                  disabled={effectivePage === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRightIcon />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

// ── Icons ──────────────────────────────────────────────────────────────────

function ClockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function TaskIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function StepperArrowIcon({ direction }) {
  return (
    <svg
      width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
      style={direction === "up" ? { transform: "rotate(180deg)" } : undefined}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function DoorIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18" />
      <path d="M6 21V5a2 2 0 0 1 2-2h5l5 3v15" />
      <path d="M13 12v.01" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function ToastCheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ToastAlertIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function ToastCloseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

