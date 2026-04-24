import { useMemo, useState } from "react";
import styles from "../page.module.css";
import { formatSemesterLabel } from "../utils/subjectUtils";

function matchesSearch(item, query) {
  if (!query) return false;

  const normalizedQuery = query.toLowerCase();
  const haystack = `${item.subject_code} ${item.title}`.toLowerCase();
  return haystack.includes(normalizedQuery);
}

function toRgba(colorHex, alpha) {
  const normalized = String(colorHex ?? "").trim();
  const matched = normalized.match(/^#?([0-9a-fA-F]{6})$/);

  if (!matched) {
    return `rgba(59, 130, 246, ${alpha})`;
  }

  const hex = matched[1];
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function getSubjectCodeBadgeStyle(colorHex) {
  return {
    backgroundColor: toRgba(colorHex, 0.24),
    borderColor: toRgba(colorHex, 0.36),
  };
}

export default function PrerequisiteSelector({
  options,
  selectedIds,
  curriculumVersionId,
  excludedSubjectId,
  onChange,
  onClearSelected,
  disabled,
}) {
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim();

  const selectedSet = useMemo(() => new Set(selectedIds ?? []), [selectedIds]);
  const optionById = useMemo(
    () => new Map((options ?? []).map((item) => [item.id, item])),
    [options]
  );

  const filteredOptions = useMemo(() => {
    return (options ?? [])
      .filter((item) => item.curriculum_version_id === curriculumVersionId)
      .filter((item) => item.id !== excludedSubjectId)
      .filter((item) => matchesSearch(item, normalizedSearch));
  }, [options, curriculumVersionId, excludedSubjectId, normalizedSearch]);

  const selectedOptions = useMemo(() => {
    return (selectedIds ?? []).map((id) => optionById.get(id)).filter(Boolean);
  }, [optionById, selectedIds]);

  function handleToggleOption(optionId) {
    if (disabled) return;

    if (selectedSet.has(optionId)) {
      onChange((selectedIds ?? []).filter((item) => item !== optionId));
      return;
    }

    onChange([...(selectedIds ?? []), optionId]);
  }

  return (
    <div className={styles.prereqPanel}>
      <div className={styles.prereqToolbar}>
        <p className={styles.prereqHint}>Select prerequisites from curriculum-aligned subject cards.</p>
        <span className={styles.prereqCountPill}>{selectedOptions.length} selected</span>
      </div>

      <input
        className={`${styles.input} ${styles.prereqSearch}`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Type to search prerequisite by code or title"
        disabled={disabled || !curriculumVersionId}
      />

      <div className={styles.prereqCardList}>
        {!curriculumVersionId && (
          <div className={styles.prereqEmpty}>Pick a curriculum version to load prerequisite options.</div>
        )}

        {curriculumVersionId && !normalizedSearch && (
          <div className={styles.prereqEmpty}>Type at least 1 letter to show prerequisite subjects.</div>
        )}

        {curriculumVersionId && normalizedSearch && filteredOptions.length === 0 && (
          <div className={styles.prereqEmpty}>No matching prerequisite subjects in this version.</div>
        )}

        {curriculumVersionId && normalizedSearch &&
          filteredOptions.map((item) => {
            const selected = selectedSet.has(item.id);
            const cardStyle = {
              "--subject-accent": item.color_hex ?? "#3B82F6",
            };

            return (
              <button
                key={item.id}
                type="button"
                className={`${styles.prereqCard} ${selected ? styles.prereqCardActive : ""}`}
                onClick={() => handleToggleOption(item.id)}
                disabled={disabled}
                aria-pressed={selected}
                style={cardStyle}
              >
                <div className={styles.prereqCardHeader}>
                  <span
                    className={styles.prereqCodeBadge}
                    style={getSubjectCodeBadgeStyle(item.color_hex)}
                  >
                    {item.subject_code}
                  </span>
                  <span
                    className={`${styles.statusBadge} ${
                      item.is_active ? styles.statusActive : styles.statusInactive
                    }`}
                  >
                    {item.is_active ? "Active" : "Archived"}
                  </span>
                </div>

                <span className={styles.prereqCardTitle}>{item.title}</span>

                <div className={styles.chipRow}>
                  <span className={styles.chip}>
                    Year {item.year_level} • {formatSemesterLabel(item.semester)}
                  </span>
                  {selected && <span className={`${styles.chip} ${styles.prereqSelectedChip}`}>Selected</span>}
                </div>
              </button>
            );
          })}
      </div>

      <div className={styles.prereqSelectedSection}>
        <div className={styles.prereqSelectedHeader}>
          <span className={styles.prereqSelectedTitle}>Selected Prerequisites</span>
          <div className={styles.prereqSelectedHeaderRight}>
            <span className={styles.prereqSelectedCount}>{selectedOptions.length}</span>
            {selectedOptions.length > 0 && (
              <button
                type="button"
                className={styles.prereqClearBtn}
                onClick={() => onClearSelected?.()}
                disabled={disabled}
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {selectedOptions.length === 0 ? (
          <span className={styles.prereqEmpty}>No prerequisites selected.</span>
        ) : (
          <div className={styles.prereqSelectedGrid}>
            {selectedOptions.map((item) => {
              const cardStyle = {
                "--subject-accent": item.color_hex ?? "#3B82F6",
              };

              return (
                <article key={item.id} className={styles.prereqSelectedCard} style={cardStyle}>
                  <div className={styles.prereqSelectedCardTop}>
                    <span
                      className={styles.prereqSelectedCodeBadge}
                      style={getSubjectCodeBadgeStyle(item.color_hex)}
                    >
                      {item.subject_code}
                    </span>

                    <button
                      type="button"
                      className={styles.prereqSelectedRemove}
                      onClick={() => handleToggleOption(item.id)}
                      disabled={disabled}
                      aria-label={`Remove ${item.subject_code}`}
                    >
                      Remove
                    </button>
                  </div>

                  <div className={styles.prereqSelectedCardMain}>
                    <span className={styles.prereqSelectedCardTitle}>{item.title}</span>
                    <span className={styles.prereqSelectedMeta}>
                      Year {item.year_level} • {formatSemesterLabel(item.semester)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

