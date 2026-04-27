"use client";
import styles from "../page.module.css";

export default function ScheduleFilterBar({
  programs,
  sections,
  filterProgram,
  filterYear,
  selectedSectionId,
  onFilterProgram,
  onFilterYear,
  onSelectSection,
}) {
  const bothSet = filterProgram !== "" && filterYear !== null;

  const filteredSections = bothSet
    ? sections.filter(
        (s) =>
          s.programs?.code === filterProgram && s.year_level === filterYear
      )
    : [];

  return (
    <div className={styles.filterCard}>
      <div className={styles.filterCardBody}>

        {/* ── Department ── */}
        <div className={styles.filterGroup}>
          <span className={styles.filterLabel}>Department</span>
          <div className={styles.filterChips}>
            {programs.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`${styles.filterChip} ${filterProgram === p.code ? styles.filterChipActive : ""}`}
                onClick={() => {
                  onFilterProgram(filterProgram === p.code ? "" : p.code);
                  onSelectSection("");
                }}
              >
                {p.code}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.filterGroupSep} />

        {/* ── Year Level ── */}
        <div className={styles.filterGroup}>
          <span className={styles.filterLabel}>Year Level</span>
          <div className={styles.filterChips}>
            {[1, 2, 3, 4].map((yr) => (
              <button
                key={yr}
                type="button"
                className={`${styles.filterChip} ${filterYear === yr ? styles.filterChipActive : ""}`}
                onClick={() => {
                  onFilterYear(filterYear === yr ? null : yr);
                  onSelectSection("");
                }}
              >
                Yr {yr}
              </button>
            ))}
          </div>
        </div>

        {/* ── Section — appears inline once both filters are picked ── */}
        {bothSet && (
          <>
            <div className={styles.filterGroupSep} />
            <div className={`${styles.filterGroup} ${styles.filterGroupFill}`}>
              <div className={styles.sectionPickerHeader}>
                <span className={styles.filterLabel}>Section</span>
                <span className={`${styles.sectionCountBadge} ${filteredSections.length === 0 ? styles.sectionCountBadgeEmpty : ""}`}>
                  {filteredSections.length}
                </span>
                {selectedSectionId && (
                  <button
                    type="button"
                    className={styles.sectionClearBtn}
                    onClick={() => onSelectSection("")}
                  >
                    Clear
                  </button>
                )}
              </div>

              {filteredSections.length === 0 ? (
                <div className={styles.sectionEmptyHint}>
                  No sections found for this combination.
                </div>
              ) : (
                <div className={styles.sectionChips}>
                  {filteredSections.map((s) => {
                    const isActive = selectedSectionId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`${styles.sectionChip} ${isActive ? styles.sectionChipActive : ""}`}
                        onClick={() => onSelectSection(isActive ? "" : s.id)}
                        title={`${s.section_code} · ${s.programs?.code ?? "—"} Year ${s.year_level}`}
                      >
                        <span className={`${styles.sectionChipCode} ${isActive ? styles.sectionChipCodeActive : ""}`}>
                          {s.section_code}
                        </span>
                        <span className={`${styles.sectionChipMeta} ${isActive ? styles.sectionChipMetaActive : ""}`}>
                          {s.programs?.code ?? "—"} · Yr {s.year_level}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

      </div>
    </div>
  );
}
