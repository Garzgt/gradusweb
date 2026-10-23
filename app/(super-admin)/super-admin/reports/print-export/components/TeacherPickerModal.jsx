"use client";
import { useState, useMemo } from "react";
import styles from "../page.module.css";

function teacherName(t) {
  const middle = t.middle_name ? ` ${t.middle_name.charAt(0)}.` : "";
  return `${t.last_name}, ${t.first_name}${middle}`;
}

export default function TeacherPickerModal({ teachers, programs, selectedIds, onConfirm, onCancel }) {
  const [draftIds, setDraftIds] = useState(() => new Set(selectedIds));
  const [mode, setMode] = useState("department"); // "department" | "teacher"
  const [deptFilter, setDeptFilter] = useState("");
  const [search, setSearch] = useState("");

  // A teacher can carry multiple department tags (or none), unlike a
  // section's single program_id — so grouping is by tag membership, and a
  // teacher may appear under more than one department here.
  const teachersByDept = useMemo(() => {
    const m = new Map();
    for (const p of programs) {
      m.set(p.id, teachers.filter((t) => (t.department_tags ?? []).includes(p.code)));
    }
    return m;
  }, [teachers, programs]);

  function deptSelectionState(programId) {
    const list = teachersByDept.get(programId) ?? [];
    const selected = list.filter((t) => draftIds.has(t.id)).length;
    return { total: list.length, selected };
  }

  function toggleDepartment(programId) {
    const list = teachersByDept.get(programId) ?? [];
    const { total, selected } = deptSelectionState(programId);
    const makeFull = !(total > 0 && selected === total);
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const t of list) {
        if (makeFull) next.add(t.id);
        else next.delete(t.id);
      }
      return next;
    });
  }

  // ── "By Teacher" tab — Department is an optional narrowing filter (a
  // teacher missing the "right" tag is still reachable here by clearing it
  // or searching by name), plus a name/employee-no search.
  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (deptFilter && !(t.department_tags ?? []).includes(deptFilter)) return false;
      if (q) {
        const name = teacherName(t).toLowerCase();
        const empNo = (t.employee_no ?? "").toLowerCase();
        if (!name.includes(q) && !empNo.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, deptFilter, search]);

  const selectedInView = useMemo(
    () => filteredTeachers.filter((t) => draftIds.has(t.id)).length,
    [filteredTeachers, draftIds]
  );
  const allVisibleSelected = filteredTeachers.length > 0 && selectedInView === filteredTeachers.length;
  const someVisibleSelected = selectedInView > 0 && !allVisibleSelected;

  function toggleTeacher(id) {
    setDraftIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllInView() {
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const t of filteredTeachers) next.add(t.id);
      return next;
    });
  }

  function deselectAllInView() {
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const t of filteredTeachers) next.delete(t.id);
      return next;
    });
  }

  function clearAll() {
    setDraftIds(new Set());
  }

  function removeTeacher(id) {
    setDraftIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  // Flat basket — a teacher can belong to more than one department's tag
  // group, so collapsing "whole department" chips (like the section picker
  // does) would double-count overlapping teachers. A plain name list avoids
  // that ambiguity entirely.
  const selectedTeachers = useMemo(
    () => teachers.filter((t) => draftIds.has(t.id)).sort((a, b) => teacherName(a).localeCompare(teacherName(b))),
    [teachers, draftIds]
  );

  const selectedCount = draftIds.size;

  return (
    <div className={styles.pickerOverlay} onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={styles.pickerModal}>
        <div className={styles.pickerHeader}>
          <div className={styles.pickerHeaderLeft}>
            <div className={styles.pickerIcon}><TeachersIcon /></div>
            <div>
              <p className={styles.pickerTitle}>Select Teachers</p>
              <p className={styles.pickerSub}>Pick whole departments at once, or search for specific teachers</p>
            </div>
          </div>
          <button type="button" className={styles.pickerClose} onClick={onCancel} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className={styles.pickerBody}>

          <div className={styles.pickerModeTabs}>
            <button
              type="button"
              className={`${styles.pickerModeTab} ${mode === "department" ? styles.pickerModeTabActive : ""}`}
              onClick={() => setMode("department")}
            >
              By Department
            </button>
            <button
              type="button"
              className={`${styles.pickerModeTab} ${mode === "teacher" ? styles.pickerModeTabActive : ""}`}
              onClick={() => setMode("teacher")}
            >
              By Teacher
            </button>
          </div>

          {mode === "department" ? (
            <div className={styles.pickerScroll}>
              {programs.map((p) => {
                const { total, selected } = deptSelectionState(p.id);
                const isFull = total > 0 && selected === total;
                const isPartial = selected > 0 && !isFull;
                const isEmpty = total === 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isEmpty}
                    className={`${styles.pickerSectionRow} ${isFull ? styles.pickerSectionRowActive : ""}`}
                    onClick={() => toggleDepartment(p.id)}
                  >
                    <span className={styles.pickerSectionRowMain}>
                      <span
                        className={
                          isFull ? styles.pickerCheckboxOn
                          : isPartial ? styles.pickerCheckboxPartial
                          : styles.pickerCheckboxOff
                        }
                      >
                        {isFull && <CheckIcon />}
                        {isPartial && <MinusIcon />}
                      </span>
                      {p.code} — {p.name}
                    </span>
                    <span className={styles.pickerRowYearTag}>
                      {isEmpty ? "No teachers tagged" : `${selected}/${total} teachers`}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className={styles.pickerFilters}>
                <div className={styles.pickerFilterField}>
                  <label className={styles.pickerFilterLabel}>Department</label>
                  <select
                    className={styles.exportSelect}
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                  >
                    <option value="">All Departments</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.code}>{p.code} — {p.name}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.pickerFilterField}>
                  <label className={styles.pickerFilterLabel}>Search</label>
                  <input
                    className={styles.pickerSearchInput}
                    type="text"
                    placeholder="Name or employee no…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {filteredTeachers.length === 0 ? (
                <div className={styles.pickerPrompt}>
                  <p className={styles.pickerPromptText}>No teachers match this filter.</p>
                </div>
              ) : (
                <>
                  <div className={styles.pickerListHeader}>
                    <span>{filteredTeachers.length} teacher{filteredTeachers.length !== 1 ? "s" : ""}</span>
                    <button
                      type="button"
                      className={styles.pickerSelectAllBtn}
                      onClick={allVisibleSelected ? deselectAllInView : selectAllInView}
                    >
                      {allVisibleSelected ? "Deselect all" : someVisibleSelected ? "Select remaining" : "Select all"}
                    </button>
                  </div>
                  <div className={styles.pickerScroll}>
                    {filteredTeachers.map((t) => {
                      const isSelected = draftIds.has(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`${styles.pickerSectionRow} ${isSelected ? styles.pickerSectionRowActive : ""}`}
                          onClick={() => toggleTeacher(t.id)}
                        >
                          <span className={styles.pickerSectionRowMain}>
                            <span className={isSelected ? styles.pickerCheckboxOn : styles.pickerCheckboxOff}>
                              {isSelected && <CheckIcon />}
                            </span>
                            {teacherName(t)}
                          </span>
                          {t.employee_no && (
                            <span className={styles.pickerRowYearTag}>{t.employee_no}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {selectedCount > 0 && (
            <div className={styles.pickerBasket}>
              <div className={styles.pickerBasketHeader}>
                <span>Selected ({selectedCount})</span>
                <button type="button" className={styles.pickerClearLink} onClick={clearAll}>Clear all</button>
              </div>
              <div className={styles.pickerBasketItems}>
                {selectedTeachers.map((t) => (
                  <span key={t.id} className={styles.pickerBasketItem}>
                    {teacherName(t)}
                    <button
                      type="button"
                      className={styles.pickerBasketItemRemove}
                      onClick={() => removeTeacher(t.id)}
                      aria-label={`Remove ${teacherName(t)}`}
                    >
                      <CloseIcon />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className={styles.pickerFooter}>
          <span className={styles.pickerFooterCount}>
            {selectedCount > 0 ? `${selectedCount} teacher${selectedCount !== 1 ? "s" : ""} selected` : "No teachers selected"}
          </span>
          <div className={styles.pickerFooterActions}>
            <button type="button" className={styles.pickerCancelBtn} onClick={onCancel}>Cancel</button>
            <button
              type="button"
              className={styles.pickerApplyBtn}
              onClick={() => onConfirm([...draftIds])}
              disabled={selectedCount === 0}
            >
              Apply Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TeachersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}
