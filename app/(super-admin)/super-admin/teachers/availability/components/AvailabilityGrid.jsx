"use client";

import { useState, useEffect, useMemo } from "react";
import AvailabilityForm from "./AvailabilityForm";
import BulkAvailabilityForm from "./BulkAvailabilityForm";
import BreaksForm from "./BreaksForm";
import BulkBreakForm from "./BulkBreakForm";
import {
  deleteAvailabilitySlotAction,
  clearTeacherTermAvailabilityAction,
  clearTeacherTermBreaksAction,
  bulkClearTeacherTermBreaksAction,
  updateTeacherEarlyDayCutoffEnabledAction,
  bulkUpdateTeachersEarlyDayCutoffEnabledAction,
  updateTeacherBreakOverrideEnabledAction,
  bulkUpdateTeachersBreakOverrideEnabledAction,
} from "../actions/availabilityActions";
import styles from "../page.module.css";

const DAYS = [
  { value: 1, label: "Monday",    short: "Mon" },
  { value: 2, label: "Tuesday",   short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday",  short: "Thu" },
  { value: 5, label: "Friday",    short: "Fri" },
  { value: 6, label: "Saturday",  short: "Sat" },
];

const PAGE_SIZE = 10;

function fmt12(t) {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const m = mStr ?? "00";
  const ampm = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${m} ${ampm}`;
}

function getAvailabilitySlot(availability, teacherId, termId, dayValue) {
  return availability.find(
    (a) => a.teacher_id === teacherId && a.term_id === termId && a.day_of_week === dayValue
  ) ?? null;
}

function countDaysSet(availability, teacherId, termId) {
  return DAYS.filter((d) =>
    availability.some(
      (a) => a.teacher_id === teacherId && a.term_id === termId && a.day_of_week === d.value
    )
  ).length;
}

export default function AvailabilityGrid({ teachers, terms, availability, breaks = [], programs = [], generationStartTime = "07:00" }) {
  const [search, setSearch]         = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  // Always the active term — no picker, so this can never be changed to a
  // different term. No terms[0] fallback either: if there's no active term,
  // there's nothing to manage here rather than silently landing on an
  // arbitrary one.
  const activeTerm = terms.find((t) => t.is_active) ?? null;
  const selectedTermId = activeTerm?.id ?? "";
  const [page, setPage]             = useState(1);
  const [focusedTeacherId, setFocusedTeacherId] = useState(null);
  const [showAdd, setShowAdd]       = useState(false);
  const [showBulk, setShowBulk]     = useState(false);
  const [addDay, setAddDay]         = useState(null);
  const [openBreaksDay, setOpenBreaksDay] = useState(null);
  const [showBulkBreak, setShowBulkBreak] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [showConfirmClearBreaks, setShowConfirmClearBreaks] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [toast, setToast]           = useState(null);
  // Optimistic override for the focused teacher's Early Start/Early End
  // flag — cleared whenever focus changes, same pattern Setup page toggles
  // use (flip immediately, revert on failure).
  const [earlyCutoffOverride, setEarlyCutoffOverride] = useState(null);
  const [earlyCutoffSaving, setEarlyCutoffSaving]     = useState(false);
  // Same optimistic-override pattern for the separate Break Override flag.
  const [breakOverrideOverride, setBreakOverrideOverride] = useState(null);
  const [breakOverrideSaving, setBreakOverrideSaving]     = useState(false);
  // Overview-table multi-select for bulk Early Start/Early End — a chosen
  // few teachers at a time, deliberately no "select all" shortcut. Persists
  // across pages/filters so a selection built up across several searches
  // isn't lost by paging.
  const [selectedTeacherIds, setSelectedTeacherIds] = useState(new Set());
  const [bulkSaving, setBulkSaving]                 = useState(false);
  const [showConfirmBulkClearBreaks, setShowConfirmBulkClearBreaks] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Dept chips: DB programs + any orphaned tags in teacher data
  const departments = useMemo(() => {
    const codes = new Set(programs.map((p) => p.code));
    for (const t of teachers) {
      for (const d of (t.department_tags ?? [])) codes.add(d);
    }
    return [...codes].sort();
  }, [programs, teachers]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (deptFilter && !(t.department_tags ?? []).includes(deptFilter)) return false;
      if (q) {
        const name = `${t.last_name} ${t.first_name}`.toLowerCase();
        const emp  = (t.employee_no ?? "").toLowerCase();
        if (!name.includes(q) && !emp.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, search, deptFilter]);

  const totalPages    = Math.max(1, Math.ceil(filteredTeachers.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const pagedTeachers = filteredTeachers.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE);
  // Select-all applies to every teacher matching the current search/department
  // filter, not just the current page — e.g. filtering to a department with
  // 25 teachers and clicking select-all selects all 25, spanning pages.
  const isAllFilteredSelected  = filteredTeachers.length > 0 && filteredTeachers.every((t) => selectedTeacherIds.has(t.id));
  const isSomeFilteredSelected = filteredTeachers.some((t) => selectedTeacherIds.has(t.id)) && !isAllFilteredSelected;
  const rangeStart    = filteredTeachers.length === 0 ? 0 : (effectivePage - 1) * PAGE_SIZE + 1;
  const rangeEnd      = Math.min(effectivePage * PAGE_SIZE, filteredTeachers.length);

  const focusedTeacher = teachers.find((t) => t.id === focusedTeacherId);
  const earlyCutoffEnabled = earlyCutoffOverride?.teacherId === focusedTeacherId
    ? earlyCutoffOverride.value
    : Boolean(focusedTeacher?.early_day_cutoff_enabled);
  const breakOverrideEnabled = breakOverrideOverride?.teacherId === focusedTeacherId
    ? breakOverrideOverride.value
    : Boolean(focusedTeacher?.break_override_enabled);
  const termLabel = activeTerm
    ? `${activeTerm.school_year} — ${activeTerm.is_summer ? "Summer Term" : `${activeTerm.semester === 1 ? "1st" : "2nd"} Semester`}`
    : "";

  const focusedSlots = useMemo(() => {
    if (!focusedTeacherId || !selectedTermId) return [];
    return availability.filter(
      (a) => a.teacher_id === focusedTeacherId && a.term_id === selectedTermId
    );
  }, [availability, focusedTeacherId, selectedTermId]);

  // Map day → single slot (max 1 per day)
  const slotByDay = useMemo(() => {
    const map = {};
    for (const s of focusedSlots) map[s.day_of_week] = s;
    return map;
  }, [focusedSlots]);

  const occupiedDays   = useMemo(() => Object.keys(slotByDay).map(Number), [slotByDay]);
  const availableDays  = DAYS.filter((d) => !occupiedDays.includes(d.value));
  const allDaysFilled  = availableDays.length === 0;

  // Map availability_id → breaks for that day's window
  const breaksByAvailabilityId = useMemo(() => {
    const map = {};
    for (const b of breaks) {
      if (!map[b.availability_id]) map[b.availability_id] = [];
      map[b.availability_id].push(b);
    }
    return map;
  }, [breaks]);

  const openBreaksSlot = openBreaksDay != null ? slotByDay[openBreaksDay] : null;
  const openBreaksList = openBreaksSlot ? (breaksByAvailabilityId[openBreaksSlot.id] ?? []) : [];

  // Every break across every day for the focused teacher+term — the global
  // counterpart to the per-day "Clear All Breaks" inside BreaksForm.jsx.
  const focusedBreaks = useMemo(
    () => focusedSlots.flatMap((s) => breaksByAvailabilityId[s.id] ?? []),
    [focusedSlots, breaksByAvailabilityId]
  );

  // Same idea as focusedBreaks above, but across every currently-selected
  // teacher — for the overview table's bulk "Clear Teacher Breaktime"
  // confirm dialog, so it can state an exact count instead of a vague
  // "some breaks will be removed."
  const selectedTeachersBreaksCount = useMemo(() => {
    if (selectedTeacherIds.size === 0 || !selectedTermId) return 0;
    return availability
      .filter((a) => selectedTeacherIds.has(a.teacher_id) && a.term_id === selectedTermId)
      .reduce((sum, a) => sum + (breaksByAvailabilityId[a.id]?.length ?? 0), 0);
  }, [availability, selectedTeacherIds, selectedTermId, breaksByAvailabilityId]);

  // Days with hours already set this term — the only valid targets for a bulk break
  const bulkBreakDays = useMemo(() => {
    return DAYS.filter((d) => slotByDay[d.value]).map((d) => ({
      dayValue: d.value,
      label: d.short,
      availabilityId: slotByDay[d.value].id,
    }));
  }, [slotByDay]);

  const hasFilters = search !== "" || deptFilter !== "";

  function handleManage(teacherId) {
    setFocusedTeacherId(teacherId);
    setShowAdd(false);
    setShowBulk(false);
    setOpenBreaksDay(null);
    setShowBulkBreak(false);
    setEarlyCutoffOverride(null);
  }

  function handleBack() {
    setFocusedTeacherId(null);
    setShowAdd(false);
    setShowBulk(false);
    setOpenBreaksDay(null);
    setShowBulkBreak(false);
    setEarlyCutoffOverride(null);
    setBreakOverrideOverride(null);
  }

  async function handleToggleEarlyCutoff(teacherId, nextValue) {
    setEarlyCutoffOverride({ teacherId, value: nextValue });
    setEarlyCutoffSaving(true);
    const result = await updateTeacherEarlyDayCutoffEnabledAction(teacherId, nextValue);
    setEarlyCutoffSaving(false);
    if (!result.success) {
      setEarlyCutoffOverride({ teacherId, value: !nextValue });
      setToast({ message: result.message || "Failed to update.", type: "error" });
    }
  }

  async function handleToggleBreakOverride(teacherId, nextValue) {
    setBreakOverrideOverride({ teacherId, value: nextValue });
    setBreakOverrideSaving(true);
    const result = await updateTeacherBreakOverrideEnabledAction(teacherId, nextValue);
    setBreakOverrideSaving(false);
    if (!result.success) {
      setBreakOverrideOverride({ teacherId, value: !nextValue });
      setToast({ message: result.message || "Failed to update.", type: "error" });
    }
  }

  function toggleTeacherSelected(teacherId) {
    setSelectedTeacherIds((prev) => {
      const next = new Set(prev);
      if (next.has(teacherId)) next.delete(teacherId);
      else next.add(teacherId);
      return next;
    });
  }

  function toggleSelectAllFiltered() {
    setSelectedTeacherIds((prev) => {
      const next = new Set(prev);
      if (isAllFilteredSelected) {
        for (const t of filteredTeachers) next.delete(t.id);
      } else {
        for (const t of filteredTeachers) next.add(t.id);
      }
      return next;
    });
  }

  async function handleBulkEarlyCutoff(value) {
    const ids = [...selectedTeacherIds];
    if (ids.length === 0) return;
    setBulkSaving(true);
    const result = await bulkUpdateTeachersEarlyDayCutoffEnabledAction(ids, value);
    setBulkSaving(false);
    if (result.success) {
      setToast({
        message: `${value ? "Enabled" : "Disabled"} Early In, Early Out for ${result.count} teacher${result.count !== 1 ? "s" : ""}.`,
        type: "success",
      });
      setSelectedTeacherIds(new Set());
    } else {
      setToast({ message: result.message || "Failed to update selected teachers.", type: "error" });
    }
  }

  async function handleBulkBreakOverride(value) {
    const ids = [...selectedTeacherIds];
    if (ids.length === 0) return;
    setBulkSaving(true);
    const result = await bulkUpdateTeachersBreakOverrideEnabledAction(ids, value);
    setBulkSaving(false);
    if (result.success) {
      setToast({
        message: `${value ? "Enabled" : "Disabled"} Break Override for ${result.count} teacher${result.count !== 1 ? "s" : ""}.`,
        type: "success",
      });
      setSelectedTeacherIds(new Set());
    } else {
      setToast({ message: result.message || "Failed to update selected teachers.", type: "error" });
    }
  }

  async function handleBulkClearBreaks() {
    const ids = [...selectedTeacherIds];
    setShowConfirmBulkClearBreaks(false);
    if (ids.length === 0) return;
    setBulkSaving(true);
    const result = await bulkClearTeacherTermBreaksAction(ids, selectedTermId);
    setBulkSaving(false);
    if (result.success) {
      setToast({
        message: `Cleared all breaks for ${result.count} teacher${result.count !== 1 ? "s" : ""}.`,
        type: "success",
      });
      setSelectedTeacherIds(new Set());
    } else {
      setToast({ message: result.message || "Failed to clear breaks for selected teachers.", type: "error" });
    }
  }

  function openAddForDay(dayValue) {
    setAddDay(dayValue);
    setShowAdd(true);
  }

  function openAddAny() {
    setAddDay(availableDays[0]?.value ?? 1);
    setShowAdd(true);
  }

  async function handleDeleteSlot(id) {
    setPendingDelete(id);
    const result = await deleteAvailabilitySlotAction(id);
    setPendingDelete(null);
    if (result.success) {
      setToast({ message: "Slot removed.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to remove slot.", type: "error" });
    }
  }

  async function handleClearAll() {
    setShowConfirmClear(false);
    const result = await clearTeacherTermAvailabilityAction(focusedTeacherId, selectedTermId);
    if (result.success) {
      setToast({ message: "All slots cleared.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to clear.", type: "error" });
    }
  }

  async function handleClearAllBreaks() {
    setShowConfirmClearBreaks(false);
    const result = await clearTeacherTermBreaksAction(focusedTeacherId, selectedTermId);
    if (result.success) {
      setToast({ message: "All breaks cleared.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to clear breaks.", type: "error" });
    }
  }

  return (
    <>
      {/* Toast */}
      {toast && (
        <div
          className={`${styles.toast} ${toast.type === "success" ? styles.toastSuccess : styles.toastError}`}
          role="status"
          aria-live="polite"
        >
          <span className={`${styles.toastIconWrap} ${toast.type === "success" ? styles.toastIconWrapSuccess : styles.toastIconWrapError}`}>
            {toast.type === "success" ? <CheckIcon /> : <AlertIcon />}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => setToast(null)} aria-label="Dismiss">
            <XIcon size={13} />
          </button>
        </div>
      )}

      {/* Page Header */}
      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Teacher Availability</h1>
          <p className={styles.pageSubtitle}>
            View and manage available days and time windows per teacher per academic term.
          </p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{teachers.length} teachers</span>
            <span className={styles.metaPill}>{terms.length} terms</span>
          </div>
        </div>
      </section>

      {/* ── OVERVIEW MODE ── */}
      {!focusedTeacherId && (
        <>
          <div className={styles.filterBar}>
            <div className={styles.filterRow}>
              {/* Search */}
              <div className={styles.filterSearchWrap}>
                <SearchIcon />
                <input
                  className={styles.filterSearch}
                  type="text"
                  placeholder="Search by name or employee no…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                />
                {search && (
                  <button className={styles.filterSearchClear} onClick={() => setSearch("")} aria-label="Clear search">
                    <XIcon size={10} />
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
                  {departments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
              </div>
            </div>
          </div>

          {selectedTeacherIds.size > 0 && (
            <div className={styles.bulkActionBar}>
              <span className={styles.bulkActionCount}>{selectedTeacherIds.size} selected</span>
              <div className={styles.bulkActionButtons}>
                <span className={styles.bulkActionGroupLabel}>Early In, Early Out:</span>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => handleBulkEarlyCutoff(true)}
                  disabled={bulkSaving}
                >
                  Enable
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => handleBulkEarlyCutoff(false)}
                  disabled={bulkSaving}
                >
                  Disable
                </button>
                <span className={styles.bulkActionGroupLabel}>Break Override:</span>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => handleBulkBreakOverride(true)}
                  disabled={bulkSaving}
                >
                  Enable
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => handleBulkBreakOverride(false)}
                  disabled={bulkSaving}
                >
                  Disable
                </button>
                <button
                  type="button"
                  className={styles.btnDanger}
                  onClick={() => setShowConfirmBulkClearBreaks(true)}
                  disabled={bulkSaving}
                  style={{ background: "#dc2626", color: "#fff", border: "none" }}
                >
                  Clear Teacher Breaktime
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setSelectedTeacherIds(new Set())}
                  disabled={bulkSaving}
                >
                  Clear selection
                </button>
              </div>
            </div>
          )}

          {filteredTeachers.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}><UserIcon /></span>
              <h2 className={styles.emptyTitle}>No teachers found</h2>
              <p className={styles.emptyBody}>
                {hasFilters ? "Try adjusting your search or department filter." : "No teachers have been added yet."}
              </p>
            </div>
          ) : (
            <div className={styles.tableCard}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.thCheckbox}>
                      <input
                        type="checkbox"
                        checked={isAllFilteredSelected}
                        ref={(el) => { if (el) el.indeterminate = isSomeFilteredSelected; }}
                        onChange={toggleSelectAllFiltered}
                        aria-label={isAllFilteredSelected ? "Unselect all matching teachers" : "Select all matching teachers"}
                        title={isAllFilteredSelected ? `Unselect all ${filteredTeachers.length} matching teachers` : `Select all ${filteredTeachers.length} matching teachers`}
                      />
                    </th>
                    <th>Teacher</th>
                    <th>Department</th>
                    {DAYS.map((d) => (
                      <th key={d.value} className={styles.thCenter}>{d.short}</th>
                    ))}
                    <th className={styles.thCenter}>Coverage</th>
                    <th className={styles.thCenter}>Early In/Out</th>
                    <th className={styles.thCenter}>Break Override</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedTeachers.map((teacher) => {
                    const displayName = `${teacher.last_name}, ${teacher.first_name}`;
                    const dept = teacher.department_tags?.[0] ?? null;
                    const daysSet = selectedTermId
                      ? countDaysSet(availability, teacher.id, selectedTermId)
                      : 0;
                    const coverageClass = daysSet === 6
                      ? styles.coverageFull
                      : daysSet > 0
                      ? styles.coveragePartial
                      : styles.coverageNone;
                    const isSelected = selectedTeacherIds.has(teacher.id);
                    return (
                      <tr key={teacher.id} className={isSelected ? styles.trSelected : ""}>
                        <td className={styles.tdCheckbox}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleTeacherSelected(teacher.id)}
                            aria-label={`Select ${displayName}`}
                          />
                        </td>
                        <td>
                          <div className={styles.teacherName}>{displayName}</div>
                          {teacher.employee_no && (
                            <div className={styles.employeeNo}>{teacher.employee_no}</div>
                          )}
                        </td>
                        <td>
                          {dept ? (
                            <span className={styles.deptBadge}>{dept}</span>
                          ) : (
                            <span style={{ color: "#c6cfda", fontSize: "0.82rem" }}>—</span>
                          )}
                        </td>
                        {DAYS.map((d) => {
                          const slot = selectedTermId
                            ? getAvailabilitySlot(availability, teacher.id, selectedTermId, d.value)
                            : null;
                          const hasBreak = slot ? (breaksByAvailabilityId[slot.id]?.length > 0) : false;
                          return (
                            <td key={d.value} className={styles.tdCenter}>
                              {slot ? (
                                <span className={styles.dayCheckWrap}>
                                  <span className={styles.dayCheck} title={hasBreak ? "Slot set — has a break" : "Slot set"}>
                                    <SmallCheckIcon />
                                  </span>
                                  {hasBreak && <span className={styles.dayBreakDot} title="Has a break" />}
                                </span>
                              ) : (
                                <span className={styles.dayUnset} title="No slot" />
                              )}
                            </td>
                          );
                        })}
                        <td className={styles.tdCenter}>
                          <span className={`${styles.coverageBadge} ${coverageClass}`}>
                            {selectedTermId ? `${daysSet} / 6` : "—"}
                          </span>
                        </td>
                        <td className={styles.tdCenter}>
                          {teacher.early_day_cutoff_enabled ? (
                            <span className={styles.earlyCutoffBadgeOn} title="Early In, Early Out is enabled for this teacher">On</span>
                          ) : (
                            <span className={styles.earlyCutoffBadgeOff}>—</span>
                          )}
                        </td>
                        <td className={styles.tdCenter}>
                          {teacher.break_override_enabled ? (
                            <span className={styles.earlyCutoffBadgeOn} title="Break Override is enabled for this teacher">On</span>
                          ) : (
                            <span className={styles.earlyCutoffBadgeOff}>—</span>
                          )}
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button className={styles.manageBtn} onClick={() => handleManage(teacher.id)}>
                              Manage
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {filteredTeachers.length > PAGE_SIZE && (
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
                    <span key={`ellipsis-${i}`} className={styles.pageEllipsis}>…</span>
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

      {/* ── DETAIL MODE ── */}
      {focusedTeacherId && focusedTeacher && (
        <>
          <div className={styles.detailBar}>
            <button className={styles.backBtn} onClick={handleBack}>
              <ArrowLeftIcon /> All Teachers
            </button>

            <span className={styles.detailTeacherName}>
              {focusedTeacher.last_name}, {focusedTeacher.first_name}
            </span>

            {focusedTeacher.department_tags?.[0] && (
              <span className={styles.detailDept}>{focusedTeacher.department_tags[0]}</span>
            )}

            <div className={styles.earlyCutoffToggleWrap} title={`When on, a ${fmt12(generationStartTime)} class for this teacher blocks any other class that day at or after the campus-wide cutoff time (set on the Generation Setup page).`}>
              <span className={styles.earlyCutoffToggleLabel}>Early In, Early Out</span>
              <label className={styles.toggleSwitch} htmlFor={`early-cutoff-${focusedTeacher.id}`}>
                <input
                  id={`early-cutoff-${focusedTeacher.id}`}
                  type="checkbox"
                  className={styles.toggleInput}
                  checked={earlyCutoffEnabled}
                  disabled={earlyCutoffSaving}
                  onChange={(e) => handleToggleEarlyCutoff(focusedTeacher.id, e.target.checked)}
                />
                <span className={styles.toggleTrack} />
              </label>
            </div>

            <div className={styles.earlyCutoffToggleWrap} title="When on, this teacher's break can be crossed as a last resort if nothing else works. You will be asked to approve or reject the placement afterward.">
              <span className={styles.earlyCutoffToggleLabel}>Break Override</span>
              <label className={styles.toggleSwitch} htmlFor={`break-override-${focusedTeacher.id}`}>
                <input
                  id={`break-override-${focusedTeacher.id}`}
                  type="checkbox"
                  className={styles.toggleInput}
                  checked={breakOverrideEnabled}
                  disabled={breakOverrideSaving}
                  onChange={(e) => handleToggleBreakOverride(focusedTeacher.id, e.target.checked)}
                />
                <span className={styles.toggleTrack} />
              </label>
            </div>

            <div className={styles.detailSpacer} />

            {selectedTermId && (
              <div className={styles.detailActions}>
                <button
                  className={styles.btnDanger}
                  onClick={() => setShowConfirmClear(true)}
                  disabled={focusedSlots.length === 0}
                >
                  <TrashIcon /> Clear All
                </button>
                <button
                  className={styles.btnSecondary}
                  onClick={() => setShowConfirmClearBreaks(true)}
                  disabled={focusedBreaks.length === 0}
                  title={focusedBreaks.length === 0 ? "No breaks set this term" : undefined}
                >
                  <ClockIcon /> Clear All Breaks
                </button>
                <button
                  className={styles.btnSecondary}
                  onClick={() => setShowBulk(true)}
                  disabled={allDaysFilled}
                  title={allDaysFilled ? "All days already have slots" : undefined}
                >
                  <ListIcon /> Multi-Day Hours
                </button>
                <button
                  className={styles.btnSecondary}
                  onClick={() => setShowBulkBreak(true)}
                  disabled={occupiedDays.length === 0}
                  title={occupiedDays.length === 0 ? "Set hours on at least one day first" : undefined}
                >
                  <ClockIcon /> Multi-Day Break
                </button>
                <button
                  className={styles.btnPrimary}
                  onClick={openAddAny}
                  disabled={allDaysFilled}
                  title={allDaysFilled ? "All days already have slots" : undefined}
                >
                  + Add Slot
                </button>
              </div>
            )}
          </div>

          {!selectedTermId ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}><CalendarIcon /></span>
              <h2 className={styles.emptyTitle}>No active term</h2>
              <p className={styles.emptyBody}>
                Activate an academic term to view and edit this teacher&apos;s weekly availability.
              </p>
            </div>
          ) : (
            <div className={styles.gridWrap}>
              {DAYS.map((d) => {
                const slot = slotByDay[d.value] ?? null;
                const dayBreaks = slot ? (breaksByAvailabilityId[slot.id] ?? []) : [];
                return (
                  <div
                    key={d.value}
                    className={`${styles.dayCard} ${slot ? styles.dayCardFilled : ""}`}
                  >
                    <div className={styles.dayHeader}>
                      <span className={styles.dayName}>{d.short}</span>
                      {slot && <span className={styles.slotSetBadge}>Set</span>}
                    </div>

                    <div className={styles.dayBody}>
                      {slot ? (
                        <div className={styles.daySlotDisplay}>
                          <div className={styles.slotTimeBlock}>
                            <span className={styles.slotTimeLarge}>{fmt12(slot.start_time)}</span>
                            <span className={styles.slotTimeSep}>to</span>
                            <span className={styles.slotTimeLarge}>{fmt12(slot.end_time)}</span>
                            {dayBreaks.length > 0 && (
                              <span
                                className={styles.breaksPreview}
                                title={dayBreaks.map((b) => `${fmt12(b.start_time)} – ${fmt12(b.end_time)}`).join(", ")}
                              >
                                <SmallClockIcon />
                                {dayBreaks.length === 1
                                  ? `${fmt12(dayBreaks[0].start_time)}–${fmt12(dayBreaks[0].end_time)}`
                                  : `${dayBreaks.length} breaks`}
                              </span>
                            )}
                          </div>
                          <div className={styles.daySlotActions}>
                            <button
                              className={styles.slotDeleteBtn}
                              onClick={() => handleDeleteSlot(slot.id)}
                              disabled={pendingDelete === slot.id}
                              title="Remove this slot"
                            >
                              <TrashIcon /> Remove
                            </button>
                            <button
                              className={styles.breakManageBtn}
                              onClick={() => setOpenBreaksDay(d.value)}
                              title="Manage breaks for this day"
                            >
                              <ClockIcon /> Breaks
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          className={styles.dayEmptyArea}
                          onClick={() => openAddForDay(d.value)}
                        >
                          <PlusIcon />
                          <span>Set Time</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Add slot form */}
      {showAdd && focusedTeacherId && selectedTermId && (
        <AvailabilityForm
          teacherId={focusedTeacherId}
          termId={selectedTermId}
          defaultDay={addDay}
          occupiedDays={occupiedDays}
          onCancel={() => setShowAdd(false)}
          onSuccess={() => {
            setShowAdd(false);
            setToast({ message: "Slot added.", type: "success" });
          }}
          onError={(msg) => setToast({ message: msg || "Failed to add slot.", type: "error" })}
        />
      )}

      {/* Bulk form */}
      {showBulk && focusedTeacherId && selectedTermId && (
        <BulkAvailabilityForm
          teacherId={focusedTeacherId}
          termId={selectedTermId}
          occupiedDays={occupiedDays}
          onCancel={() => setShowBulk(false)}
          onSuccess={() => {
            setShowBulk(false);
            setToast({ message: "Slots added.", type: "success" });
          }}
          onError={(msg) => setToast({ message: msg || "Failed to add slots.", type: "error" })}
        />
      )}

      {/* Breaks form */}
      {openBreaksDay != null && openBreaksSlot && (
        <BreaksForm
          availabilityId={openBreaksSlot.id}
          dayLabel={DAYS.find((d) => d.value === openBreaksDay)?.short ?? ""}
          windowStart={openBreaksSlot.start_time}
          windowEnd={openBreaksSlot.end_time}
          breaks={openBreaksList}
          onClose={() => setOpenBreaksDay(null)}
        />
      )}

      {/* Bulk break form */}
      {showBulkBreak && focusedTeacherId && selectedTermId && (
        <BulkBreakForm
          days={bulkBreakDays}
          onCancel={() => setShowBulkBreak(false)}
          onSuccess={(message) => {
            setShowBulkBreak(false);
            setToast({ message, type: "success" });
          }}
          onError={(message) => setToast({ message, type: "error" })}
        />
      )}

      {/* Confirm clear */}
      {showConfirmClear && (
        <div className={styles.dialogOverlay}>
          <div className={styles.dialog}>
            <div className={styles.dialogDangerHeader}>
              <span className={styles.dialogDangerIcon}><TrashIcon /></span>
              <div>
                <h2 className={styles.dialogTitle}>Clear All Slots?</h2>
                <p style={{ fontSize: "0.82rem", color: "#6b7d94", margin: "4px 0 0 0" }}>
                  {focusedTeacher?.last_name}, {focusedTeacher?.first_name} · {termLabel}
                </p>
              </div>
            </div>
            <p className={styles.dialogBodyWarning}>
              This will permanently remove all {focusedSlots.length} slot{focusedSlots.length !== 1 ? "s" : ""} for this teacher in the selected term. This cannot be undone.
            </p>
            <div className={styles.dialogActions}>
              <button className={styles.btnCancel} onClick={() => setShowConfirmClear(false)}>Cancel</button>
              <button
                className={styles.btnDanger}
                onClick={handleClearAll}
                style={{ background: "#dc2626", color: "#fff", border: "none" }}
              >
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm clear breaks */}
      {showConfirmClearBreaks && (
        <div className={styles.dialogOverlay}>
          <div className={styles.dialog}>
            <div className={styles.dialogDangerHeader}>
              <span className={styles.dialogDangerIcon}><ClockIcon /></span>
              <div>
                <h2 className={styles.dialogTitle}>Clear All Breaks?</h2>
                <p style={{ fontSize: "0.82rem", color: "#6b7d94", margin: "4px 0 0 0" }}>
                  {focusedTeacher?.last_name}, {focusedTeacher?.first_name} · {termLabel}
                </p>
              </div>
            </div>
            <p className={styles.dialogBodyWarning}>
              This will permanently remove all {focusedBreaks.length} break{focusedBreaks.length !== 1 ? "s" : ""} across every day for this teacher in the selected term. Their day/time slots themselves are not affected. This cannot be undone.
            </p>
            <div className={styles.dialogActions}>
              <button className={styles.btnCancel} onClick={() => setShowConfirmClearBreaks(false)}>Cancel</button>
              <button
                className={styles.btnDanger}
                onClick={handleClearAllBreaks}
                style={{ background: "#dc2626", color: "#fff", border: "none" }}
              >
                Yes, Clear All Breaks
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm bulk clear breaks — overview table's multi-select version
          of "Confirm clear breaks" above, across every selected teacher
          instead of just the focused one. */}
      {showConfirmBulkClearBreaks && (
        <div className={styles.dialogOverlay}>
          <div className={styles.dialog}>
            <div className={styles.dialogDangerHeader}>
              <span className={styles.dialogDangerIcon}><ClockIcon /></span>
              <div>
                <h2 className={styles.dialogTitle}>Clear Teacher Breaktime?</h2>
                <p style={{ fontSize: "0.82rem", color: "#6b7d94", margin: "4px 0 0 0" }}>
                  {selectedTeacherIds.size} teacher{selectedTeacherIds.size !== 1 ? "s" : ""} selected · {termLabel}
                </p>
              </div>
            </div>
            <p className={styles.dialogBodyWarning}>
              This will permanently remove all {selectedTeachersBreaksCount} break{selectedTeachersBreaksCount !== 1 ? "s" : ""} across every day for {selectedTeacherIds.size} selected teacher{selectedTeacherIds.size !== 1 ? "s" : ""} in the selected term. Their day/time slots themselves are not affected. This cannot be undone.
            </p>
            <div className={styles.dialogActions}>
              <button className={styles.btnCancel} onClick={() => setShowConfirmBulkClearBreaks(false)}>Cancel</button>
              <button
                className={styles.btnDanger}
                onClick={handleBulkClearBreaks}
                style={{ background: "#dc2626", color: "#fff", border: "none" }}
              >
                Yes, Clear All Breaks
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Icons ──────────────────────────────────────────────────────────────────

function XIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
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

function ArrowLeftIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 16 14" />
    </svg>
  );
}

function SmallClockIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 16 14" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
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

function UserIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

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

function SmallCheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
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

