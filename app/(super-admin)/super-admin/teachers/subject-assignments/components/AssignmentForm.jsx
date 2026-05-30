"use client";
import { useState, useMemo } from "react";
import { createMultipleAssignmentsAction } from "../actions/assignmentActions";
import styles from "../page.module.css";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };
const SEMESTER_SHORT = { 1: "1st Sem", 2: "2nd Sem" };
const YEAR_LABEL = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year" };
const YEARS = [1, 2, 3, 4];
const SEMESTERS = [1, 2];

export default function AssignmentForm({
  teacher,
  term,
  availableSubjects,
  programMap,
  versions,
  onSuccess,
  onCancel,
  onError,
}) {
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [versionFilter, setVersionFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [semFilter, setSemFilter] = useState("");
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [basketOpen, setBasketOpen] = useState(true);

  const allFiltersSet = versionFilter !== "" && yearFilter !== "" && semFilter !== "";

  // Enrich each version with its program code for chip labels
  const versionList = useMemo(
    () =>
      versions.map((v) => ({
        ...v,
        programCode: programMap[v.program_id] ?? "—",
      })),
    [versions, programMap]
  );

  const filteredSubjects = useMemo(() => {
    if (!allFiltersSet) return [];
    const q = search.trim().toLowerCase();
    return availableSubjects.filter((s) => {
      if (s.curriculum_version_id !== versionFilter) return false;
      if (s.year_level !== yearFilter) return false;
      if (s.semester !== semFilter) return false;
      if (q && !s.subject_code.toLowerCase().includes(q) && !s.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [availableSubjects, allFiltersSet, versionFilter, yearFilter, semFilter, search]);

  // Subjects selected from combos outside the current filter view
  const crossSelected = useMemo(() => {
    const currentIds = new Set(filteredSubjects.map((s) => s.id));
    return availableSubjects.filter((s) => selectedIds.has(s.id) && !currentIds.has(s.id));
  }, [availableSubjects, selectedIds, filteredSubjects]);

  // Group cross-selected by dept · year · sem for the basket
  const basketGroups = useMemo(() => {
    const groups = {};
    for (const s of crossSelected) {
      const dept = programMap[s.program_id] ?? "—";
      const key = `${dept} · ${YEAR_LABEL[s.year_level]} · ${SEMESTER_SHORT[s.semester]}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    }
    return groups;
  }, [crossSelected, programMap]);

  // How many of the currently visible subjects are already selected
  const selectedInView = useMemo(
    () => filteredSubjects.filter((s) => selectedIds.has(s.id)).length,
    [filteredSubjects, selectedIds]
  );

  // How many subjects are selected per version (for chip badges)
  const selectionCountByVersion = useMemo(() => {
    const counts = {};
    for (const s of availableSubjects) {
      if (!selectedIds.has(s.id)) continue;
      if (!s.curriculum_version_id) continue;
      counts[s.curriculum_version_id] = (counts[s.curriculum_version_id] ?? 0) + 1;
    }
    return counts;
  }, [availableSubjects, selectedIds]);

  // Filter toggles — switching filters keeps selections intact
  function toggleVersion(id) {
    setVersionFilter((prev) => (prev === id ? "" : id));
    setSearch("");
  }

  function toggleYear(y) {
    setYearFilter((prev) => (prev === y ? "" : y));
    setSearch("");
  }

  function toggleSem(s) {
    setSemFilter((prev) => (prev === s ? "" : s));
    setSearch("");
  }

  function toggleSubject(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function removeFromBasket(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  // Adds all currently filtered subjects to the selection (additive)
  function selectAll() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const s of filteredSubjects) next.add(s.id);
      return next;
    });
  }

  // Removes only the currently visible filtered subjects from selection
  function deselectAllInView() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const s of filteredSubjects) next.delete(s.id);
      return next;
    });
  }

  function clearAll() {
    setSelectedIds(new Set());
  }

  async function handleAssign() {
    if (selectedIds.size === 0 || submitting) return;
    setSubmitting(true);
    const result = await createMultipleAssignmentsAction(
      teacher.id,
      [...selectedIds],
      term.id
    );
    setSubmitting(false);
    if (result.success) onSuccess(result.message);
    else onError(result.message || "Failed to assign subjects.");
  }

  const teacherName = `${teacher.last_name}, ${teacher.first_name}${
    teacher.middle_name ? " " + teacher.middle_name[0] + "." : ""
  }`;
  const termLabel = term ? `${term.school_year} — ${SEMESTER_LABEL[term.semester] ?? ""}` : "";
  const selectedCount = selectedIds.size;
  const allVisibleSelected = filteredSubjects.length > 0 && selectedInView === filteredSubjects.length;
  const someVisibleSelected = selectedInView > 0 && !allVisibleSelected;
  const hasCrossSelected = crossSelected.length > 0;

  return (
    <div className={styles.formOverlay} onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={styles.assignModal}>

        {/* ── Header ── */}
        <div className={styles.assignModalHeader}>
          <div className={styles.assignModalHeaderLeft}>
            <div className={styles.assignModalIcon}><BookAssignIcon /></div>
            <div>
              <p className={styles.assignModalTitle}>Assign Subjects</p>
              <p className={styles.assignModalSub}>{teacherName} &middot; {termLabel}</p>
            </div>
          </div>
          <button
            className={styles.assignModalClose}
            onClick={onCancel}
            aria-label="Close"
            disabled={submitting}
          >
            <CloseIcon />
          </button>
        </div>

        {/* ── Body ── */}
        <div className={styles.assignModalBody}>

          {/* Filters — switching combos keeps selections intact */}
          <div className={styles.assignFilters}>
            <div className={styles.assignFilterRow}>
              <span className={`${styles.assignFilterLabel} ${versionFilter ? styles.assignFilterLabelDone : ""}`}>
                {versionFilter ? <StepDoneIcon /> : <StepDotIcon />}
                Curriculum
              </span>
              <div className={styles.chipRow}>
                {versionList.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`${styles.chip} ${versionFilter === v.id ? styles.chipActive : ""}`}
                    onClick={() => toggleVersion(v.id)}
                  >
                    <span className={styles.chipVersionCode}>{v.programCode}</span>
                    {v.name}
                    {selectionCountByVersion[v.id] ? (
                      <span className={`${styles.chipBadge} ${versionFilter === v.id ? styles.chipBadgeActive : ""}`}>
                        {selectionCountByVersion[v.id]}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.assignFilterRow}>
              <span className={`${styles.assignFilterLabel} ${yearFilter !== "" ? styles.assignFilterLabelDone : ""}`}>
                {yearFilter !== "" ? <StepDoneIcon /> : <StepDotIcon />}
                Year
              </span>
              <div className={styles.chipRow}>
                {YEARS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={`${styles.chip} ${yearFilter === y ? styles.chipActive : ""}`}
                    onClick={() => toggleYear(y)}
                  >
                    {YEAR_LABEL[y]}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.assignFilterRow}>
              <span className={`${styles.assignFilterLabel} ${semFilter !== "" ? styles.assignFilterLabelDone : ""}`}>
                {semFilter !== "" ? <StepDoneIcon /> : <StepDotIcon />}
                Semester
              </span>
              <div className={styles.chipRow}>
                {SEMESTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`${styles.chip} ${semFilter === s ? styles.chipActive : ""}`}
                    onClick={() => toggleSem(s)}
                  >
                    {SEMESTER_SHORT[s]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ── Cross-filter basket — subjects selected from other combos ── */}
          {hasCrossSelected && (
            <div className={styles.basketPanel}>
              <button
                type="button"
                className={styles.basketToggle}
                onClick={() => setBasketOpen((v) => !v)}
              >
                <span className={styles.basketToggleLeft}>
                  <span className={styles.basketBadge}>{crossSelected.length}</span>
                  <span className={styles.basketToggleLabel}>
                    Selected from other sections
                  </span>
                </span>
                <span className={`${styles.basketChevron} ${basketOpen ? styles.basketChevronOpen : ""}`}>
                  <ChevronDownIcon />
                </span>
              </button>

              {basketOpen && (
                <div className={styles.basketBody}>
                  {Object.entries(basketGroups).map(([groupKey, groupSubjects]) => (
                    <div key={groupKey} className={styles.basketGroup}>
                      <div className={styles.basketGroupLabel}>{groupKey}</div>
                      <div className={styles.basketGroupItems}>
                        {groupSubjects.map((s) => (
                          <div key={s.id} className={styles.basketItem}>
                            <span
                              className={styles.basketItemDot}
                              style={{ background: s.color_hex ?? "#3b82f6" }}
                            />
                            <span className={styles.basketItemCode}>{s.subject_code}</span>
                            <span className={styles.basketItemTitle}>{s.title}</span>
                            <span className={styles.basketItemUnits}>{s.credit_units}u</span>
                            <button
                              type="button"
                              className={styles.basketItemRemove}
                              onClick={() => removeFromBasket(s.id)}
                              aria-label={`Remove ${s.subject_code}`}
                            >
                              <ClearIcon />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Subject picker ── */}
          {!allFiltersSet ? (
            <div className={styles.filterRequiredPrompt}>
              <span className={styles.filterRequiredIcon}><FilterIcon /></span>
              <p className={styles.filterRequiredTitle}>
                {selectedCount > 0 ? "Pick another section" : "Select all three filters above"}
              </p>
              <p className={styles.filterRequiredSub}>
                {selectedCount > 0
                  ? `${selectedCount} subject${selectedCount !== 1 ? "s" : ""} already in your selection. Change the filters to add more from a different section.`
                  : "Choose a Program, Year, and Semester to browse available subjects."}
              </p>
              <div className={styles.filterStepList}>
                <div className={`${styles.filterStepItem} ${versionFilter ? styles.filterStepDone : ""}`}>
                  {versionFilter ? <MiniCheckIcon /> : <MiniCircleIcon />}
                  <span>Curriculum{versionFilter ? `: ${versionList.find(v => v.id === versionFilter)?.name ?? ""}` : ""}</span>
                </div>
                <div className={`${styles.filterStepItem} ${yearFilter !== "" ? styles.filterStepDone : ""}`}>
                  {yearFilter !== "" ? <MiniCheckIcon /> : <MiniCircleIcon />}
                  <span>Year Level{yearFilter !== "" ? `: ${YEAR_LABEL[yearFilter]}` : ""}</span>
                </div>
                <div className={`${styles.filterStepItem} ${semFilter !== "" ? styles.filterStepDone : ""}`}>
                  {semFilter !== "" ? <MiniCheckIcon /> : <MiniCircleIcon />}
                  <span>Semester{semFilter !== "" ? `: ${SEMESTER_SHORT[semFilter]}` : ""}</span>
                </div>
              </div>
            </div>
          ) : filteredSubjects.length === 0 && !search ? (
            <div className={styles.subjectEmpty}>
              <span className={styles.subjectEmptyIcon}><BookIcon /></span>
              <p className={styles.subjectEmptyText}>
                All subjects for this combination are already assigned to this teacher.
              </p>
            </div>
          ) : (
            <>
              {/* Search within filtered results */}
              <div className={styles.assignSearchWrap}>
                <span className={styles.assignSearchIcon}><SearchIcon /></span>
                <input
                  className={styles.assignSearch}
                  type="text"
                  placeholder="Search within results…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className={styles.assignSearchClear}
                    onClick={() => setSearch("")}
                    aria-label="Clear"
                  >
                    <ClearIcon />
                  </button>
                )}
              </div>

              {/* Count row + select-all */}
              {filteredSubjects.length > 0 && (
                <div className={styles.subjectListHeader}>
                  <span className={styles.subjectResultCount}>
                    {filteredSubjects.length} subject{filteredSubjects.length !== 1 ? "s" : ""}
                    {selectedInView > 0 && (
                      <span className={styles.subjectResultSelected}> · {selectedInView} selected</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className={styles.selectAllBtn}
                    onClick={allVisibleSelected ? deselectAllInView : selectAll}
                  >
                    {allVisibleSelected
                      ? "Deselect all"
                      : someVisibleSelected
                      ? "Select remaining"
                      : "Select all"}
                  </button>
                </div>
              )}

              {filteredSubjects.length === 0 ? (
                <div className={styles.subjectEmpty}>
                  <p className={styles.subjectEmptyText}>No subjects match your search.</p>
                </div>
              ) : (
                <div className={styles.subjectScroll}>
                  {filteredSubjects.map((s) => {
                    const dept = programMap[s.program_id] ?? "—";
                    const isSelected = selectedIds.has(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`${styles.subjectCard} ${isSelected ? styles.subjectCardActive : ""}`}
                        onClick={() => toggleSubject(s.id)}
                      >
                        <span
                          className={styles.subjectColorBar}
                          style={{ background: s.color_hex ?? "#3b82f6" }}
                        />
                        <span className={styles.subjectCardBody}>
                          <span className={styles.subjectCardTop}>
                            <span className={styles.subjectCardCode}>{s.subject_code}</span>
                            <span className={styles.subjectCardTitle}>{s.title}</span>
                          </span>
                          <span className={styles.subjectCardMeta}>
                            <span className={styles.subjectCardDeptTag}>{dept}</span>
                            <span className={styles.subjectCardSep}>·</span>
                            <span className={styles.subjectCardUnits}>{s.credit_units} units</span>
                          </span>
                        </span>
                        <span className={styles.subjectCardCheckWrap}>
                          {isSelected ? (
                            <span className={styles.subjectCheckboxOn}><CheckIcon /></span>
                          ) : (
                            <span className={styles.subjectCheckboxOff} />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Footer ── */}
        <div className={styles.assignModalFooter}>
          <div className={styles.assignFooterLeft}>
            {selectedCount > 0 ? (
              <>
                <span className={styles.selectedCountBadge}>{selectedCount}</span>
                <span className={styles.selectedCountLabel}>
                  subject{selectedCount !== 1 ? "s" : ""} selected
                </span>
                <button type="button" className={styles.selectedClearLink} onClick={clearAll}>
                  Clear all
                </button>
              </>
            ) : (
              <span className={styles.assignSelectedHint}>
                {allFiltersSet ? "Tap subjects above to select them." : "Select a Curriculum, Year, and Semester above."}
              </span>
            )}
          </div>
          <div className={styles.assignModalActions}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.btnSubmit}
              onClick={handleAssign}
              disabled={submitting || selectedCount === 0}
            >
              {submitting
                ? "Assigning…"
                : selectedCount > 0
                ? `Assign ${selectedCount} Subject${selectedCount !== 1 ? "s" : ""}`
                : "Assign"}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────

function BookAssignIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <line x1="12" y1="7" x2="16" y2="7" />
      <line x1="12" y1="11" x2="16" y2="11" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function FilterIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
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
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function StepDoneIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function StepDotIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function MiniCheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function MiniCircleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
