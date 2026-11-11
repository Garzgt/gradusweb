"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getActiveTeachersForSwitch } from "../actions/manageActions";
import styles from "../page.module.css";

// Lets the Teacher Schedule modal switch which teacher it's showing without
// closing/reopening — same popover shell (venuePop*/filterChip* CSS) as
// PoolTeacherPopover.jsx's "Claim Teacher" picker, but deliberately simpler:
// no subject, no capacity/open-time checks, no slot search — just "find a
// teacher and look at their calendar." Mounted only while open (see
// ViewScheduleModal.jsx), so a plain mount-time fetch is enough; no key
// trick needed since there's only ever one of these at a time.
export default function TeacherSwitchPopover({ state, onSelect, onClose, title = "Switch Teacher", subtitle = "View a different teacher's schedule" }) {
  const [teachers, setTeachers] = useState([]);
  const [query,    setQuery]    = useState("");
  const [dept,     setDept]     = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const ref      = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    getActiveTeachersForSwitch()
      .then(data => setTeachers(data))
      .catch(e => setError(e.message ?? "Failed to load teachers"))
      .finally(() => setLoading(false));
    setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  // Close on outside click
  useEffect(() => {
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  // Close on Escape
  useEffect(() => {
    function handler(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const departments = useMemo(() => {
    const set = new Set();
    for (const t of teachers) for (const d of t.department_tags ?? []) set.add(d);
    return [...set].sort();
  }, [teachers]);

  const filtered = useMemo(() => {
    return teachers.filter(t => {
      if (dept && !(t.department_tags ?? []).includes(dept)) return false;
      const name = `${t.first_name} ${t.middle_name ?? ""} ${t.last_name}`.toLowerCase();
      return name.includes(query.toLowerCase());
    });
  }, [teachers, dept, query]);

  if (!state) return null;

  // Anchored below-and-centered on the trigger button's own rect, clamped
  // to the viewport — same positioning math as PoolTeacherPopover.jsx.
  const { rect } = state;
  const POPOVER_WIDTH  = 280;
  const POPOVER_HEIGHT = 420;
  const top  = Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - POPOVER_HEIGHT - 8));
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8));

  return (
    <div
      ref={ref}
      className={styles.venuePop}
      style={{
        top, left, position: "fixed",
        width: POPOVER_WIDTH, height: POPOVER_HEIGHT,
        display: "flex", flexDirection: "column",
      }}
    >
      <div className={styles.venuePopHeader} style={{ flexShrink: 0 }}>
        <p className={styles.venuePopTitle}>{title}</p>
        <p className={styles.venuePopSub}>{subtitle}</p>
      </div>

      {departments.length > 1 && (
        <div
          className={styles.filterChips}
          style={{ padding: "0 10px 8px", flexWrap: "wrap", justifyContent: "center", flexShrink: 0 }}
        >
          <button
            type="button"
            className={`${styles.filterChip} ${dept === null ? styles.filterChipActive : ""}`}
            style={{ padding: "0 9px" }}
            onClick={() => setDept(null)}
          >
            All
          </button>
          {departments.map(d => (
            <button
              key={d}
              type="button"
              className={`${styles.filterChip} ${dept === d ? styles.filterChipActive : ""}`}
              style={{ padding: "0 9px" }}
              onClick={() => setDept(d)}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      <input
        ref={inputRef}
        className={styles.venuePopSearch}
        style={{ flexShrink: 0 }}
        placeholder="Search teacher…"
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      <div className={styles.venuePopList} style={{ flex: 1, maxHeight: "none" }}>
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
          <div className={styles.venuePopEmpty}>
            {teachers.length === 0 ? "No active teachers found." : "No teacher matches the current filter."}
          </div>
        )}
        {!loading && !error && filtered.map(teacher => {
          const isCurrent = teacher.id === state.currentTeacherId;
          return (
            <button
              key={teacher.id}
              type="button"
              className={`${styles.venuePopItem} ${isCurrent ? styles.venuePopItemDisabled : ""}`}
              onClick={() => !isCurrent && onSelect(teacher)}
              disabled={isCurrent}
              title={isCurrent ? "Already viewing this teacher" : undefined}
            >
              <div>
                <div className={styles.venuePopItemName}>{teacher.last_name}, {teacher.first_name}</div>
                <div className={styles.venuePopItemType}>
                  {(teacher.department_tags ?? []).join(", ") || "—"}
                </div>
              </div>
              {isCurrent && (
                <span className={`${styles.venuePopItemBadge} ${styles.venuePopItemBadgeAvail}`}>
                  Viewing
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
