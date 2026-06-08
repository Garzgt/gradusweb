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
  usedTeachingHours,
  maxTeachingHours,
  usedCreditUnits = 0,
  maxCreditUnits = 21,
  onSuccess,
  onCancel,
  onError,
}) {
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [programFilter, setProgramFilter] = useState("");
  const [versionFilter, setVersionFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [semFilter, setSemFilter] = useState("");
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [basketOpen, setBasketOpen] = useState(true);

  const allFiltersSet = programFilter !== "" && versionFilter !== "" && yearFilter !== "" && semFilter !== "";

  // Enrich each version with its program code
  const versionList = useMemo(
    () =>
      versions.map((v) => ({
        ...v,
        programCode: programMap[v.program_id] ?? "—",
      })),
    [versions, programMap]
  );

  // Unique programs derived from available curriculum versions
  const programList = useMemo(() => {
    const seen = new Set();
    return versionList.reduce((acc, v) => {
      if (!seen.has(v.program_id)) {
        seen.add(v.program_id);
        acc.push({ id: v.program_id, code: v.programCode });
      }
      return acc;
    }, []);
  }, [versionList]);

  // Versions filtered by selected program
  const filteredVersionList = useMemo(
    () => (programFilter ? versionList.filter((v) => v.program_id === programFilter) : []),
    [versionList, programFilter]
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

  function chForSubj(s) {
    if (!s) return 0;
    return (s.lec_units ?? 0) + (s.lab_units ?? 0) * 3;
  }

  const selectedTeachingHours = useMemo(
    () => [...selectedIds].reduce((sum, id) => {
      const s = availableSubjects.find((sub) => sub.id === id);
      return sum + chForSubj(s);
    }, 0),
    [selectedIds, availableSubjects]
  );

  const selectedCreditUnits = useMemo(
    () => [...selectedIds].reduce((sum, id) => {
      const s = availableSubjects.find((sub) => sub.id === id);
      return sum + (s?.credit_units ?? 0);
    }, 0),
    [selectedIds, availableSubjects]
  );

  const remainingHours = maxTeachingHours - usedTeachingHours;
  const projectedHours = usedTeachingHours + selectedTeachingHours;
  const projectedUnits = usedCreditUnits + selectedCreditUnits;
  const wouldExceedLimit = projectedHours > maxTeachingHours;

  const alreadyAtHoursLimit = usedTeachingHours >= maxTeachingHours;
  const alreadyAtUnitsLimit = maxCreditUnits > 0 && usedCreditUnits >= maxCreditUnits;
  const alreadyAtLimit = alreadyAtHoursLimit || alreadyAtUnitsLimit;

  // Bar percentages — base = already used, added = selected in this session
  const hrsBasePct  = maxTeachingHours > 0 ? Math.min(100, (usedTeachingHours / maxTeachingHours) * 100) : 0;
  const hrsTotalPct = maxTeachingHours > 0 ? (projectedHours / maxTeachingHours) * 100 : 0;
  const hrsAddedPct = Math.max(0, Math.min(100 - hrsBasePct, hrsTotalPct - hrsBasePct));
  const hrsExceeds  = hrsTotalPct > 100;
  const hrsHigh     = hrsTotalPct >= 80 && !hrsExceeds;

  const uBasePct  = maxCreditUnits > 0 ? Math.min(100, (usedCreditUnits / maxCreditUnits) * 100) : 0;
  const uTotalPct = maxCreditUnits > 0 ? (projectedUnits / maxCreditUnits) * 100 : 0;
  const uAddedPct = Math.max(0, Math.min(100 - uBasePct, uTotalPct - uBasePct));
  const uExceeds  = uTotalPct > 100;
  const uHigh     = uTotalPct >= 80 && !uExceeds;

  function toggleSubject(id) {
    if (alreadyAtLimit && !selectedIds.has(id)) return;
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
    if (alreadyAtLimit) return;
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

          {/* ── Fixed top: indicator + filters + basket ── */}
          <div className={styles.assignBodyFixed}>

          {/* Load indicator */}
          <div className={styles.assignLoadIndicator}>
            {/* Teaching Hours */}
            <div className={styles.assignLoadRow}>
              <span className={styles.assignLoadLabel}>Teaching Hours</span>
              <div className={styles.assignLoadBarWrap}>
                <div className={styles.assignLoadTrack}>
                  <div
                    className={`${styles.assignLoadBase} ${hrsExceeds ? styles.assignLoadBaseDanger : ""}`}
                    style={{ width: `${hrsBasePct}%` }}
                  />
                  {selectedTeachingHours > 0 && (
                    <div
                      className={`${styles.assignLoadAdded} ${
                        hrsExceeds ? styles.assignLoadAddedDanger : hrsHigh ? styles.assignLoadAddedHigh : ""
                      }`}
                      style={{ width: `${hrsAddedPct}%`, left: `${hrsBasePct}%` }}
                    />
                  )}
                </div>
              </div>
              <span className={`${styles.assignLoadValue} ${hrsExceeds ? styles.assignLoadValueDanger : ""}`}>
                {projectedHours} / {maxTeachingHours} hrs
                {selectedTeachingHours > 0 && (
                  <span className={`${styles.assignLoadDelta} ${hrsExceeds ? styles.assignLoadDeltaDanger : hrsHigh ? styles.assignLoadDeltaHigh : ""}`}>
                    {" "}+{selectedTeachingHours}
                  </span>
                )}
              </span>
            </div>

            {/* Credit Units */}
            <div className={styles.assignLoadRow}>
              <span className={styles.assignLoadLabel}>Credit Units</span>
              <div className={styles.assignLoadBarWrap}>
                <div className={styles.assignLoadTrack}>
                  <div
                    className={`${styles.assignLoadBase} ${uExceeds ? styles.assignLoadBaseDanger : ""}`}
                    style={{ width: `${uBasePct}%` }}
                  />
                  {selectedCreditUnits > 0 && (
                    <div
                      className={`${styles.assignLoadAdded} ${
                        uExceeds ? styles.assignLoadAddedDanger : uHigh ? styles.assignLoadAddedHigh : ""
                      }`}
                      style={{ width: `${uAddedPct}%`, left: `${uBasePct}%` }}
                    />
                  )}
                </div>
              </div>
              <span className={`${styles.assignLoadValue} ${uExceeds ? styles.assignLoadValueDanger : ""}`}>
                {projectedUnits.toFixed(1)} / {maxCreditUnits} units
                {selectedCreditUnits > 0 && (
                  <span className={`${styles.assignLoadDelta} ${uExceeds ? styles.assignLoadDeltaDanger : uHigh ? styles.assignLoadDeltaHigh : ""}`}>
                    {" "}+{selectedCreditUnits}
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Filters */}
          <div className={styles.assignFilters}>
            <div className={styles.assignFilterGrid}>

              {/* Department / Course */}
              <div className={styles.assignFilterField}>
                <label className={`${styles.assignFilterFieldLabel} ${programFilter ? styles.assignFilterFieldLabelDone : ""}`}>
                  {programFilter ? <StepDoneIcon /> : <StepDotIcon />}
                  Department / Course
                </label>
                <div className={styles.assignSelectWrap}>
                  <select
                    className={`${styles.assignSelect} ${programFilter ? styles.assignSelectActive : ""}`}
                    value={programFilter}
                    onChange={(e) => {
                      setProgramFilter(e.target.value);
                      setVersionFilter("");
                      setSearch("");
                    }}
                  >
                    <option value="">— Select Department —</option>
                    {programList.map((p) => (
                      <option key={p.id} value={p.id}>{p.code}</option>
                    ))}
                  </select>
                  <span className={styles.assignSelectChevron}><ChevronDownIcon /></span>
                </div>
              </div>

              {/* Curriculum — only shown after program is selected */}
              <div className={styles.assignFilterField}>
                <label className={`${styles.assignFilterFieldLabel} ${versionFilter ? styles.assignFilterFieldLabelDone : ""}`}>
                  {versionFilter ? <StepDoneIcon /> : <StepDotIcon />}
                  Curriculum
                </label>
                <div className={styles.assignSelectWrap}>
                  <select
                    className={`${styles.assignSelect} ${versionFilter ? styles.assignSelectActive : ""}`}
                    value={versionFilter}
                    disabled={!programFilter}
                    onChange={(e) => { setVersionFilter(e.target.value); setSearch(""); }}
                  >
                    <option value="">
                      {programFilter ? "— Select Curriculum —" : "— Select Department first —"}
                    </option>
                    {filteredVersionList.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                        {selectionCountByVersion[v.id] ? ` (${selectionCountByVersion[v.id]} selected)` : ""}
                      </option>
                    ))}
                  </select>
                  <span className={styles.assignSelectChevron}><ChevronDownIcon /></span>
                </div>
              </div>

              {/* Year Level */}
              <div className={styles.assignFilterField}>
                <label className={`${styles.assignFilterFieldLabel} ${yearFilter !== "" ? styles.assignFilterFieldLabelDone : ""}`}>
                  {yearFilter !== "" ? <StepDoneIcon /> : <StepDotIcon />}
                  Year Level
                </label>
                <div className={styles.assignSelectWrap}>
                  <select
                    className={`${styles.assignSelect} ${yearFilter !== "" ? styles.assignSelectActive : ""}`}
                    value={yearFilter}
                    onChange={(e) => { setYearFilter(e.target.value === "" ? "" : Number(e.target.value)); setSearch(""); }}
                  >
                    <option value="">— Select Year —</option>
                    {YEARS.map((y) => (
                      <option key={y} value={y}>{YEAR_LABEL[y]}</option>
                    ))}
                  </select>
                  <span className={styles.assignSelectChevron}><ChevronDownIcon /></span>
                </div>
              </div>

              {/* Semester */}
              <div className={styles.assignFilterField}>
                <label className={`${styles.assignFilterFieldLabel} ${semFilter !== "" ? styles.assignFilterFieldLabelDone : ""}`}>
                  {semFilter !== "" ? <StepDoneIcon /> : <StepDotIcon />}
                  Semester
                </label>
                <div className={styles.assignSelectWrap}>
                  <select
                    className={`${styles.assignSelect} ${semFilter !== "" ? styles.assignSelectActive : ""}`}
                    value={semFilter}
                    onChange={(e) => { setSemFilter(e.target.value === "" ? "" : Number(e.target.value)); setSearch(""); }}
                  >
                    <option value="">— Select Semester —</option>
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>{SEMESTER_LABEL[s]}</option>
                    ))}
                  </select>
                  <span className={styles.assignSelectChevron}><ChevronDownIcon /></span>
                </div>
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

          </div>{/* end assignBodyFixed */}

          {/* ── Scrollable subject area ── */}
          <div className={styles.assignBodyScroll}>

          {/* ── Limit-reached banner ── */}
          {alreadyAtLimit && (
            <div className={styles.limitReachedBanner}>
              <span className={styles.limitReachedIconWrap}><BlockIcon /></span>
              <div>
                <p className={styles.limitReachedTitle}>Teaching load limit reached</p>
                <p className={styles.limitReachedSub}>
                  This teacher cannot be assigned additional subjects this term.
                  {alreadyAtHoursLimit && ` Teaching hours at capacity (${usedTeachingHours}/${maxTeachingHours} hrs).`}
                  {alreadyAtUnitsLimit && ` Credit units at capacity (${usedCreditUnits.toFixed(1)}/${maxCreditUnits} units).`}
                </p>
              </div>
            </div>
          )}

          {/* ── Subject picker ── */}
          {!allFiltersSet ? (
            <div className={styles.filterRequiredPrompt}>
              <span className={styles.filterRequiredIcon}><FilterIcon /></span>
              <p className={styles.filterRequiredTitle}>
                {selectedCount > 0 ? "Pick another section" : "Select all four filters above"}
              </p>
              <p className={styles.filterRequiredSub}>
                {selectedCount > 0
                  ? `${selectedCount} subject${selectedCount !== 1 ? "s" : ""} already in your selection. Change the filters to add more from a different section.`
                  : "Choose a Department, Curriculum, Year Level, and Semester to browse subjects."}
              </p>
              <div className={styles.filterStepList}>
                <div className={`${styles.filterStepItem} ${programFilter ? styles.filterStepDone : ""}`}>
                  {programFilter ? <MiniCheckIcon /> : <MiniCircleIcon />}
                  <span>Department{programFilter ? `: ${programList.find(p => p.id === programFilter)?.code ?? ""}` : ""}</span>
                </div>
                <div className={`${styles.filterStepItem} ${versionFilter ? styles.filterStepDone : ""}`}>
                  {versionFilter ? <MiniCheckIcon /> : <MiniCircleIcon />}
                  <span>Curriculum{versionFilter ? `: ${filteredVersionList.find(v => v.id === versionFilter)?.name ?? ""}` : ""}</span>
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
                  {!alreadyAtLimit && (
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
                  )}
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
                    const isBlocked = alreadyAtLimit && !isSelected;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`${styles.subjectCard} ${isSelected ? styles.subjectCardActive : ""} ${isBlocked ? styles.subjectCardBlocked : ""}`}
                        onClick={() => toggleSubject(s.id)}
                        disabled={isBlocked}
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
                            <span className={styles.subjectCardUnits}>{s.credit_units}u</span>
                            <span className={styles.subjectCardSep}>·</span>
                            <span className={styles.subjectCardUnits}>{chForSubj(s)} teaching hrs</span>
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

          </div>{/* end assignBodyScroll */}
        </div>

        {/* ── Footer ── */}
        <div className={styles.assignModalFooter}>
          <div className={styles.assignFooterLeft}>
            {selectedCount > 0 ? (
              <>
                <span className={styles.selectedCountBadge}>{selectedCount}</span>
                <span className={styles.selectedCountLabel}>
                  subject{selectedCount !== 1 ? "s" : ""}
                </span>
                <span
                  className={styles.selectedCountLabel}
                  style={{ color: wouldExceedLimit ? "#dc2626" : undefined }}
                >
                  &nbsp;· {selectedTeachingHours} hrs
                  {wouldExceedLimit && ` (exceeds limit by ${projectedHours - maxTeachingHours}h)`}
                </span>
                <button type="button" className={styles.selectedClearLink} onClick={clearAll}>
                  Clear all
                </button>
              </>
            ) : (
              <span className={styles.assignSelectedHint}>
                {allFiltersSet
                  ? `${remainingHours} teaching hrs remaining.`
                  : "Select a Curriculum, Year, and Semester above."}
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
              disabled={submitting || selectedCount === 0 || wouldExceedLimit}
            >
              {submitting
                ? "Assigning…"
                : wouldExceedLimit
                ? "Exceeds Hour Limit"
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

function BlockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </svg>
  );
}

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
