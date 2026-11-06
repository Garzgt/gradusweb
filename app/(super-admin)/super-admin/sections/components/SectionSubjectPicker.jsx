"use client";

import { useState, useEffect, useMemo } from "react";
import { getSectionRosterAction, saveSectionRosterAction } from "../actions/sectionRosterActions";
import styles from "../page.module.css";

const YEAR_LABEL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };
const SEM_LABEL  = { 1: "1st Sem", 2: "2nd Sem" };

function teacherName(t) {
  if (!t) return "";
  const middle = t.middle_name ? ` ${t.middle_name[0]}.` : "";
  return `${t.last_name}, ${t.first_name}${middle}`;
}

// section: { id, term_id, program_id, section_code }
export default function SectionSubjectPicker({ section, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  // [{ subject_id, teacher_id }] — every existing Teacher Subject Assignment
  // row for this term, regardless of section (that table has no section_id).
  const [assignedTeachers, setAssignedTeachers] = useState([]);
  // Map<subject_id, teacher_id | null> — presence of a key = selected
  const [picks, setPicks] = useState(new Map());
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [semFilter, setSemFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await getSectionRosterAction(section.id, section.program_id, section.term_id);
      if (cancelled) return;
      if (!result.success) {
        setLoadError(result.message || "Failed to load subjects.");
        setLoading(false);
        return;
      }
      setSubjects(result.subjects);
      setTeachers(result.teachers);
      setAssignedTeachers(result.assignedTeachers);
      // Drop any existing pick (e.g. a legacy NSTP entry) that no longer
      // resolves against the pickable subject list — otherwise it would stay
      // invisible in the cart yet still get included on the next Save.
      const pickableIds = new Set(result.subjects.map((s) => s.id));
      setPicks(
        new Map(
          result.roster
            .filter((r) => pickableIds.has(r.subject_id))
            .map((r) => [r.subject_id, r.teacher_id])
        )
      );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [section.id, section.program_id, section.term_id]);

  // Which teacher(s) are already formally on record for each subject this
  // term, via the existing Teacher Subject Assignments table.
  const assignedBySubject = useMemo(() => {
    const map = new Map();
    for (const row of assignedTeachers) {
      if (!map.has(row.subject_id)) map.set(row.subject_id, []);
      map.get(row.subject_id).push(row.teacher_id);
    }
    return map;
  }, [assignedTeachers]);

  const departmentOptions = useMemo(() => {
    const set = new Set();
    for (const t of teachers) {
      for (const d of t.department_tags ?? []) set.add(d);
    }
    return [...set].sort();
  }, [teachers]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((s) => {
      if (yearFilter !== "" && s.year_level !== Number(yearFilter)) return false;
      if (semFilter !== "" && s.semester !== Number(semFilter)) return false;
      if (q && !s.subject_code.toLowerCase().includes(q) && !s.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [subjects, search, yearFilter, semFilter]);

  // Selected subjects, newest pick last — Map preserves insertion order, so
  // this doubles as "most recently added appears at the bottom of the cart."
  const selectedSubjects = useMemo(
    () => [...picks.keys()].map((id) => subjects.find((s) => s.id === id)).filter(Boolean),
    [subjects, picks]
  );

  // Teacher options for one subject's dropdown: already-assigned teachers
  // for THIS subject sorted first (marked), then narrowed by the department
  // filter — except the currently-picked teacher is always kept reachable
  // even if they don't match the filter, so switching departments never
  // silently hides an existing pick.
  function teacherOptionsFor(subjectId, currentTeacherId) {
    const assignedIds = new Set(assignedBySubject.get(subjectId) ?? []);
    const pool = teachers.filter(
      (t) =>
        t.id === currentTeacherId ||
        assignedIds.has(t.id) ||
        !deptFilter ||
        (t.department_tags ?? []).includes(deptFilter)
    );
    return [...pool].sort((a, b) => {
      const aAssigned = assignedIds.has(a.id);
      const bAssigned = assignedIds.has(b.id);
      if (aAssigned !== bAssigned) return aAssigned ? -1 : 1;
      return teacherName(a).localeCompare(teacherName(b));
    });
  }

  function toggleSubject(subjectId) {
    setPicks((prev) => {
      const next = new Map(prev);
      if (next.has(subjectId)) {
        next.delete(subjectId);
      } else {
        // Auto-fill when exactly one teacher is already assigned to this
        // subject this term — nothing to decide, so don't make the admin
        // re-pick someone already on record. Leave blank when there's zero
        // or more than one candidate (genuinely ambiguous).
        const assigned = assignedBySubject.get(subjectId) ?? [];
        next.set(subjectId, assigned.length === 1 ? assigned[0] : null);
      }
      return next;
    });
  }

  function setTeacherFor(subjectId, teacherId) {
    setPicks((prev) => {
      const next = new Map(prev);
      next.set(subjectId, teacherId || null);
      return next;
    });
  }

  async function handleSave() {
    setSubmitting(true);
    setError(null);
    const items = [...picks.entries()].map(([subject_id, teacher_id]) => ({ subject_id, teacher_id }));
    const result = await saveSectionRosterAction(section.id, section.term_id, items);
    setSubmitting(false);
    if (result.success) onSaved();
    else setError(result.message || "Failed to save roster.");
  }

  const missingTeacherCount = selectedSubjects.filter((s) => !picks.get(s.id)).length;
  const selectedTotalUnits = selectedSubjects.reduce((sum, s) => sum + (Number(s.credit_units) || 0), 0);
  // Reflects the current year-level/semester/search filter on the right-hand
  // browse list below — a separate count from the picks in the left cart.
  const filteredTotalUnits = filteredSubjects.reduce((sum, s) => sum + (Number(s.credit_units) || 0), 0);

  return (
    <div className={styles.formOverlay}>
      <div className={`${styles.sfPanel} ${styles.srPanelWide}`}>
        <div className={styles.sfHeader}>
          <div className={styles.sfHeaderLeft}>
            <div className={styles.sfHeaderIcon}>
              <BookIcon />
            </div>
            <div>
              <div className={styles.sfHeaderMeta}>
                <span className={styles.sfHeaderBadge}>Summer</span>
              </div>
              <p className={styles.sfHeaderCode}>{section.section_code}</p>
              <p className={styles.sfHeaderSub}>Pick backlog subjects and teachers</p>
            </div>
          </div>
          <button type="button" className={styles.sfCloseBtn} onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        {loading ? (
          <div className={styles.sfBody}>
            <p className={styles.sfToggleSub}>Loading subjects…</p>
          </div>
        ) : loadError ? (
          <div className={styles.sfBody}>
            <p className={styles.fieldError}>{loadError}</p>
          </div>
        ) : (
          <div className={styles.srLayout}>
            {/* ── Left: selected subjects + per-subject teacher assignment ── */}
            <div className={styles.srSidebar}>
              <div className={styles.srSidebarTop}>
                <div className={styles.srSidebarStatsRow}>
                  <div className={styles.srSidebarStatCard}>
                    <span className={styles.srSidebarStatValue}>{selectedSubjects.length}</span>
                    <span className={styles.srSidebarStatLabel}>Total Subjects</span>
                  </div>
                  <div className={styles.srSidebarStatCard}>
                    <span className={styles.srSidebarStatValue}>{selectedTotalUnits}</span>
                    <span className={styles.srSidebarStatLabel}>Total Units</span>
                  </div>
                </div>

                {departmentOptions.length > 0 && (
                  <div className={styles.srSidebarFilter}>
                    <label className={styles.srSidebarFilterLabel}>Filter teachers by department</label>
                    <select
                      className={styles.sfInput}
                      value={deptFilter}
                      onChange={(e) => setDeptFilter(e.target.value)}
                    >
                      <option value="">All departments</option>
                      {departmentOptions.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className={styles.srSidebarScroll}>
              {selectedSubjects.length === 0 ? (
                <p className={styles.srSidebarEmpty}>
                  Nothing picked yet. Check subjects on the right to add them here.
                </p>
              ) : (
                <div className={styles.srSidebarList}>
                  {selectedSubjects.map((s) => {
                    const pickedTeacher = picks.get(s.id) ?? "";
                    const options = teacherOptionsFor(s.id, pickedTeacher);
                    const assignedIds = new Set(assignedBySubject.get(s.id) ?? []);
                    return (
                      <div key={s.id} className={styles.srSidebarItem}>
                        <div className={styles.srSidebarItemTop}>
                          <span
                            className={styles.srChipDot}
                            style={{ background: s.color_hex ?? "#3b82f6" }}
                          />
                          <span className={styles.srSidebarItemCode}>{s.subject_code}</span>
                          <button
                            type="button"
                            className={styles.srChipRemove}
                            onClick={() => toggleSubject(s.id)}
                            aria-label={`Remove ${s.subject_code}`}
                          >
                            <CloseIcon />
                          </button>
                        </div>
                        <p className={styles.srSidebarItemTitle}>{s.title}</p>
                        <select
                          className={`${styles.srTeacherSelect} ${!pickedTeacher ? styles.srTeacherSelectEmpty : ""}`}
                          value={pickedTeacher}
                          onChange={(e) => setTeacherFor(s.id, e.target.value)}
                        >
                          <option value="">No teacher yet</option>
                          {options.map((t) => (
                            <option key={t.id} value={t.id}>
                              {assignedIds.has(t.id) ? "✓ " : ""}{teacherName(t)}
                              {assignedIds.has(t.id) ? " — already assigned" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedSubjects.length > 0 && missingTeacherCount > 0 && (
                <p className={styles.srSidebarNote}>
                  {missingTeacherCount} subject{missingTeacherCount !== 1 ? "s" : ""} still need{missingTeacherCount === 1 ? "s" : ""} a teacher — you can save now and finish this later.
                </p>
              )}
              </div>
            </div>

            {/* ── Right: subject browser ── */}
            <div className={styles.srMain}>
              <div className={styles.srStatsRow}>
                <div className={styles.srStatCard}>
                  <span className={styles.srStatValue}>{filteredSubjects.length}</span>
                  <span className={styles.srStatLabel}>Total Subjects</span>
                </div>
                <div className={styles.srStatCard}>
                  <span className={styles.srStatValue}>{filteredTotalUnits}</span>
                  <span className={styles.srStatLabel}>Total Units</span>
                </div>
              </div>

              <div className={styles.srMainFilters}>
                <div className={styles.sfGrid2}>
                  <select
                    className={styles.sfInput}
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                  >
                    <option value="">All year levels</option>
                    {Object.entries(YEAR_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>{l} Year</option>
                    ))}
                  </select>
                  <select
                    className={styles.sfInput}
                    value={semFilter}
                    onChange={(e) => setSemFilter(e.target.value)}
                  >
                    <option value="">Both semesters</option>
                    {Object.entries(SEM_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <input
                  className={styles.sfInput}
                  type="text"
                  placeholder="Search subject code or title…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className={styles.srListScroll}>
                {filteredSubjects.length === 0 ? (
                  <p className={styles.sfToggleSub}>No subjects match.</p>
                ) : (
                  filteredSubjects.map((s) => {
                    const isSelected = picks.has(s.id);
                    const hasAssignment = (assignedBySubject.get(s.id) ?? []).length > 0;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`${styles.srItem} ${isSelected ? styles.srItemActive : ""}`}
                        onClick={() => toggleSubject(s.id)}
                      >
                        <span
                          className={styles.srItemCheck}
                          style={isSelected ? { background: "#16a34a", borderColor: "#16a34a" } : undefined}
                        >
                          {isSelected && <CheckIcon />}
                        </span>
                        <span
                          className={styles.srChipDot}
                          style={{ background: s.color_hex ?? "#3b82f6" }}
                        />
                        <span className={styles.srItemCode}>{s.subject_code}</span>
                        <span className={styles.srItemTitle}>{s.title}</span>
                        {hasAssignment && (
                          <span className={styles.srItemAssignedTag} title="A teacher is already assigned to this subject this term">
                            Teacher on record
                          </span>
                        )}
                        <span className={styles.srItemMeta}>
                          {YEAR_LABEL[s.year_level]} Yr · {SEM_LABEL[s.semester]} · {s.credit_units}u
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {error && <p className={styles.fieldError}>{error}</p>}
            </div>
          </div>
        )}

        <div className={styles.sfFooter}>
          <button type="button" className={styles.btnCancel} onClick={onClose} disabled={submitting}>
            Close
          </button>
          <button
            type="button"
            className={styles.sfBtnSubmit}
            onClick={handleSave}
            disabled={submitting || loading}
          >
            {submitting ? "Saving…" : `Save Roster${selectedSubjects.length ? ` (${selectedSubjects.length})` : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function BookIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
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
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
