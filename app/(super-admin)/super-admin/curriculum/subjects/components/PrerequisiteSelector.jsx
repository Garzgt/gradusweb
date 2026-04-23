import { useMemo, useState } from "react";
import styles from "../page.module.css";
import { formatSemesterLabel } from "../utils/subjectUtils";

function matchesSearch(item, query) {
  if (!query) return true;

  const haystack = `${item.subject_code} ${item.title}`.toLowerCase();
  return haystack.includes(query.toLowerCase());
}

export default function PrerequisiteSelector({
  options,
  selectedIds,
  curriculumVersionId,
  excludedSubjectId,
  onChange,
  disabled,
}) {
  const [search, setSearch] = useState("");

  const selectedSet = useMemo(() => new Set(selectedIds ?? []), [selectedIds]);

  const filteredOptions = useMemo(() => {
    return (options ?? [])
      .filter((item) => item.curriculum_version_id === curriculumVersionId)
      .filter((item) => item.id !== excludedSubjectId)
      .filter((item) => matchesSearch(item, search));
  }, [options, curriculumVersionId, excludedSubjectId, search]);

  const selectedOptions = useMemo(() => {
    const selectedMap = new Set(selectedIds ?? []);
    return (options ?? []).filter((item) => selectedMap.has(item.id));
  }, [options, selectedIds]);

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
      <input
        className={`${styles.input} ${styles.prereqSearch}`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search prerequisite by code or title"
        disabled={disabled || !curriculumVersionId}
      />

      <div className={styles.prereqList}>
        {!curriculumVersionId && (
          <div className={styles.prereqEmpty}>Pick a curriculum version to load prerequisite options.</div>
        )}

        {curriculumVersionId && filteredOptions.length === 0 && (
          <div className={styles.prereqEmpty}>No matching prerequisite subjects in this version.</div>
        )}

        {curriculumVersionId &&
          filteredOptions.map((item) => {
            const selected = selectedSet.has(item.id);

            return (
              <button
                key={item.id}
                type="button"
                className={`${styles.prereqItem} ${selected ? styles.prereqItemActive : ""}`}
                onClick={() => handleToggleOption(item.id)}
                disabled={disabled}
              >
                <span className={styles.prereqItemCode}>{item.subject_code}</span>
                <span className={styles.prereqItemTitle}>{item.title}</span>
                <span className={styles.prereqItemMeta}>
                  Year {item.year_level} • {formatSemesterLabel(item.semester)}
                </span>
              </button>
            );
          })}
      </div>

      <div className={styles.selectedPrereqList}>
        {selectedOptions.length === 0 ? (
          <span className={styles.prereqEmpty}>No prerequisites selected.</span>
        ) : (
          selectedOptions.map((item) => (
            <span key={item.id} className={styles.selectedPrereqChip}>
              {item.subject_code}
              <button
                type="button"
                className={styles.selectedPrereqRemove}
                onClick={() => handleToggleOption(item.id)}
                disabled={disabled}
                aria-label={`Remove ${item.subject_code}`}
              >
                ×
              </button>
            </span>
          ))
        )}
      </div>
    </div>
  );
}

