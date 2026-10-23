"use client";
import { useState, useMemo } from "react";
import styles from "../page.module.css";

const YEAR_LABEL = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year" };
const YEARS = [1, 2, 3, 4];

export default function SectionPickerModal({ sections, programs, selectedIds, onConfirm, onCancel }) {
  const [draftIds, setDraftIds] = useState(() => new Set(selectedIds));
  const [mode, setMode] = useState("department"); // "department" | "section"
  const [deptFilter, setDeptFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");

  const sectionsByDept = useMemo(() => {
    const m = new Map();
    for (const s of sections) {
      if (!m.has(s.program_id)) m.set(s.program_id, []);
      m.get(s.program_id).push(s);
    }
    return m;
  }, [sections]);

  function deptSelectionState(programId) {
    const list = sectionsByDept.get(programId) ?? [];
    const selected = list.filter((s) => draftIds.has(s.id)).length;
    return { total: list.length, selected };
  }

  function toggleDepartment(programId) {
    const list = sectionsByDept.get(programId) ?? [];
    const { total, selected } = deptSelectionState(programId);
    const makeFull = !(total > 0 && selected === total);
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const s of list) {
        if (makeFull) next.add(s.id);
        else next.delete(s.id);
      }
      return next;
    });
  }

  // ── "By Section" tab — Department narrows the list, Year Level is an
  // optional further narrowing (not a gate), so a whole department is also
  // reachable here via "Select all" with Year Level left blank.
  const filteredSections = useMemo(() => {
    if (!deptFilter) return [];
    return sections.filter(
      (s) => s.program_id === deptFilter && (yearFilter === "" || s.year_level === yearFilter)
    );
  }, [sections, deptFilter, yearFilter]);

  const selectedInView = useMemo(
    () => filteredSections.filter((s) => draftIds.has(s.id)).length,
    [filteredSections, draftIds]
  );
  const allVisibleSelected = filteredSections.length > 0 && selectedInView === filteredSections.length;
  const someVisibleSelected = selectedInView > 0 && !allVisibleSelected;

  function toggleSection(id) {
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
      for (const s of filteredSections) next.add(s.id);
      return next;
    });
  }

  function deselectAllInView() {
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const s of filteredSections) next.delete(s.id);
      return next;
    });
  }

  function clearAll() {
    setDraftIds(new Set());
  }

  function removeSection(id) {
    setDraftIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function removeDepartment(programId) {
    const list = sectionsByDept.get(programId) ?? [];
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const s of list) next.delete(s.id);
      return next;
    });
  }

  // ── Basket — always the complete, authoritative picture of what's
  // selected so far, regardless of which mode added it. A department
  // collapses to one chip when every one of its sections is selected;
  // otherwise its selected sections are listed individually.
  const basketGroups = useMemo(() => {
    const groups = [];
    for (const p of programs) {
      const { total, selected } = deptSelectionState(p.id);
      if (selected === 0) continue;
      const list = sectionsByDept.get(p.id) ?? [];
      groups.push({
        programId: p.id,
        code: p.code,
        full: total > 0 && selected === total,
        count: selected,
        sections: list.filter((s) => draftIds.has(s.id)),
      });
    }
    return groups;
  }, [programs, sectionsByDept, draftIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedCount = draftIds.size;

  return (
    <div className={styles.pickerOverlay} onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={styles.pickerModal}>
        <div className={styles.pickerHeader}>
          <div className={styles.pickerHeaderLeft}>
            <div className={styles.pickerIcon}><SectionsIcon /></div>
            <div>
              <p className={styles.pickerTitle}>Select Sections</p>
              <p className={styles.pickerSub}>Pick whole departments at once, or drill into specific sections</p>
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
              className={`${styles.pickerModeTab} ${mode === "section" ? styles.pickerModeTabActive : ""}`}
              onClick={() => setMode("section")}
            >
              By Section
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
                      {isEmpty ? "No active sections" : `${selected}/${total} sections`}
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
                    onChange={(e) => { setDeptFilter(e.target.value); setYearFilter(""); }}
                  >
                    <option value="">— Select Department —</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.pickerFilterField}>
                  <label className={styles.pickerFilterLabel}>Year Level</label>
                  <select
                    className={styles.exportSelect}
                    value={yearFilter}
                    disabled={!deptFilter}
                    onChange={(e) => setYearFilter(e.target.value === "" ? "" : Number(e.target.value))}
                  >
                    <option value="">{deptFilter ? "All Years" : "— Select Department first —"}</option>
                    {YEARS.map((y) => (
                      <option key={y} value={y}>{YEAR_LABEL[y]}</option>
                    ))}
                  </select>
                </div>
              </div>

              {!deptFilter ? (
                <div className={styles.pickerPrompt}>
                  <span className={styles.pickerPromptIcon}><SectionsIcon /></span>
                  <p className={styles.pickerPromptText}>
                    Choose a Department to browse its sections. Leave Year Level on &ldquo;All Years&rdquo; to see every section at once.
                  </p>
                </div>
              ) : filteredSections.length === 0 ? (
                <div className={styles.pickerPrompt}>
                  <p className={styles.pickerPromptText}>
                    No active sections for this Department{yearFilter !== "" ? " and Year Level" : ""}.
                  </p>
                </div>
              ) : (
                <>
                  <div className={styles.pickerListHeader}>
                    <span>{filteredSections.length} section{filteredSections.length !== 1 ? "s" : ""}</span>
                    <button
                      type="button"
                      className={styles.pickerSelectAllBtn}
                      onClick={allVisibleSelected ? deselectAllInView : selectAllInView}
                    >
                      {allVisibleSelected ? "Deselect all" : someVisibleSelected ? "Select remaining" : "Select all"}
                    </button>
                  </div>
                  <div className={styles.pickerScroll}>
                    {filteredSections.map((s) => {
                      const isSelected = draftIds.has(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`${styles.pickerSectionRow} ${isSelected ? styles.pickerSectionRowActive : ""}`}
                          onClick={() => toggleSection(s.id)}
                        >
                          <span className={styles.pickerSectionRowMain}>
                            <span className={isSelected ? styles.pickerCheckboxOn : styles.pickerCheckboxOff}>
                              {isSelected && <CheckIcon />}
                            </span>
                            {s.section_code}
                          </span>
                          {yearFilter === "" && (
                            <span className={styles.pickerRowYearTag}>{YEAR_LABEL[s.year_level] ?? s.year_level}</span>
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
                {basketGroups.map((g) =>
                  g.full ? (
                    <span key={g.programId} className={`${styles.pickerBasketItem} ${styles.pickerBasketItemFull}`}>
                      {g.code} — All ({g.count})
                      <button
                        type="button"
                        className={styles.pickerBasketItemRemove}
                        onClick={() => removeDepartment(g.programId)}
                        aria-label={`Remove all ${g.code} sections`}
                      >
                        <CloseIcon />
                      </button>
                    </span>
                  ) : (
                    g.sections.map((s) => (
                      <span key={s.id} className={styles.pickerBasketItem}>
                        {s.section_code}
                        <button
                          type="button"
                          className={styles.pickerBasketItemRemove}
                          onClick={() => removeSection(s.id)}
                          aria-label={`Remove ${s.section_code}`}
                        >
                          <CloseIcon />
                        </button>
                      </span>
                    ))
                  )
                )}
              </div>
            </div>
          )}
        </div>

        <div className={styles.pickerFooter}>
          <span className={styles.pickerFooterCount}>
            {selectedCount > 0 ? `${selectedCount} section${selectedCount !== 1 ? "s" : ""} selected` : "No sections selected"}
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

function SectionsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" />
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
