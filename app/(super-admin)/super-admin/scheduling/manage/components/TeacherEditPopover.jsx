"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getSubstituteTeachers } from "../actions/manageActions";
import styles from "../page.module.css";

export default function TeacherEditPopover({ state, termId, sectionId, onSelect, onClose }) {
  // Reset to fresh defaults whenever the parent remounts this with a new
  // `key={entry.id}` (see ManagePanel.jsx) — avoids resetting state
  // synchronously inside the effect below, which is only for the async fetch.
  const [teachers, setTeachers] = useState([]);
  const [query,    setQuery]    = useState("");
  const [dept,     setDept]     = useState("all");
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const ref      = useRef(null);
  const inputRef = useRef(null);

  // Load candidate teachers when popover opens
  useEffect(() => {
    if (!state) return;
    getSubstituteTeachers({
      termId,
      subjectId: state.entry.subject_id,
      sectionId,
      entryId:   state.entry.id,
      dayOfWeek: state.entry.day_of_week,
      startTime: state.entry.start_time,
      endTime:   state.entry.end_time,
    })
      .then(data => {
        const current = state.entry.teacher_id;
        const sorted  = [...data].sort((a, b) => {
          if (a.teacherId === current) return -1;
          if (b.teacherId === current) return 1;
          if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
          return a.lastName.localeCompare(b.lastName);
        });
        setTeachers(sorted);
      })
      .catch(e => setError(e.message ?? "Failed to load teachers"))
      .finally(() => setLoading(false));
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [state?.entry?.id]);

  // Close on outside click
  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  // Close on Escape
  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Departments present among the candidates — default is "All" so a
  // filter can never silently hide a valid substitute.
  const departments = useMemo(() => {
    const set = new Set();
    for (const t of teachers) for (const d of t.departmentTags) set.add(d);
    return [...set].sort();
  }, [teachers]);

  if (!state) return null;

  const { rect } = state;
  const top  = Math.min(rect.bottom + 6, window.innerHeight - 340);
  const left = Math.min(rect.left, window.innerWidth - 280);

  const filtered = teachers.filter(t => {
    if (dept !== "all" && !t.departmentTags.includes(dept)) return false;
    const name = `${t.firstName} ${t.middleName ?? ""} ${t.lastName}`.toLowerCase();
    return name.includes(query.toLowerCase());
  });

  return (
    <div
      ref={ref}
      className={styles.venuePop}
      style={{ top, left, position: "fixed" }}
    >
      {/* Header */}
      <div className={styles.venuePopHeader}>
        <p className={styles.venuePopTitle}>Change Teacher</p>
        <p className={styles.venuePopSub}>
          {state.entry.subjects?.subject_code ?? "—"} · {state.entry.start_time}–{state.entry.end_time}
        </p>
      </div>

      {/* Department filter */}
      {departments.length > 1 && (
        <div className={styles.filterChips} style={{ padding: "0 10px 8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`${styles.filterChip} ${dept === "all" ? styles.filterChipActive : ""}`}
            onClick={() => setDept("all")}
          >
            All
          </button>
          {departments.map(d => (
            <button
              key={d}
              type="button"
              className={`${styles.filterChip} ${dept === d ? styles.filterChipActive : ""}`}
              onClick={() => setDept(d)}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      <input
        ref={inputRef}
        className={styles.venuePopSearch}
        placeholder="Search teacher…"
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      {/* List */}
      <div className={styles.venuePopList}>
        {loading && (
          <div className={styles.venuePopLoading}>
            <div className={styles.loadingSpinner} style={{ margin: "0 auto 8px" }} />
            Loading teachers…
          </div>
        )}
        {error && (
          <div className={styles.venuePopEmpty} style={{ color: "#dc2626" }}>{error}</div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className={styles.venuePopEmpty}>No qualified teachers match</div>
        )}
        {!loading && !error && filtered.map(teacher => {
          const isCurrent  = teacher.teacherId === state.entry.teacher_id;
          const isDisabled = !isCurrent && !teacher.eligible;
          return (
            <button
              key={teacher.teacherId}
              type="button"
              className={`${styles.venuePopItem} ${isCurrent ? styles.venuePopItemActive : ""} ${isDisabled ? styles.venuePopItemDisabled : ""}`}
              onClick={() => !isDisabled && onSelect(state.entry, teacher)}
              disabled={isDisabled}
              title={isDisabled ? teacher.reason ?? "Not available at this time" : undefined}
            >
              <div>
                <div className={styles.venuePopItemName}>{teacher.lastName}, {teacher.firstName}</div>
                <div className={styles.venuePopItemType}>
                  {teacher.departmentTags.join(", ") || "—"}
                </div>
              </div>
              <span className={`${styles.venuePopItemBadge} ${
                isCurrent        ? styles.venuePopItemBadgeCurrent :
                teacher.eligible ? styles.venuePopItemBadgeAvail :
                                   styles.venuePopItemBadgeBusy
              }`}>
                {isCurrent ? "Current" : teacher.eligible ? "Available" : "Unavailable"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
