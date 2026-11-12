"use client";
import { useEffect, useRef, useState } from "react";
import styles from "../page.module.css";
import SubjectColorPicker from "../../../curriculum/subjects/components/SubjectColorPicker";
import { normalizeHexColor } from "../../../curriculum/subjects/utils/subjectUtils";
import { updateSubjectColor } from "../actions/manageActions";

// Small menu opened from a subject block's view-schedule button — same
// positioning/close shell as VenueEditPopover.jsx (rect-based fixed
// position, outside-click + Escape to close). "menu" mode just hands a
// choice up to the caller, which opens the actual modal (no data fetch of
// its own); "color" mode owns its own save, same convention every other
// popover in Manage already follows (BreakOptionsPopover, AddBreakPopover,
// etc.) — reusing Curriculum > Subjects' own color-picking UI
// (SubjectColorPicker.jsx) rather than building a second one.
export default function ViewSchedulePopover({ state, onSelect, onColorChanged, onClose }) {
  const ref = useRef(null);
  const [mode, setMode]       = useState("menu"); // "menu" | "color"
  const [colorHex, setColorHex] = useState("#3B82F6");
  const [error, setError]     = useState("");
  const [saving, setSaving]   = useState(false);

  useEffect(() => {
    if (!state) return;
    setMode("menu");
    setError("");
    setColorHex(normalizeHexColor(state.entry?.subjects?.color_hex));
  }, [state?.entry?.id]);

  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!state) return null;

  const { entry, rect } = state;
  const isColorMode = mode === "color";
  const top  = Math.min(rect.bottom + 6, window.innerHeight - (isColorMode ? 360 : 170));
  const left = Math.min(rect.left, window.innerWidth - (isColorMode ? 230 : 190));

  // OJT has no venue at all — nothing to show for "room" in that case.
  const roomDisabled = !entry.venue_id || entry.subjects?.subject_type === "ojt";

  async function handleSaveColor(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const result = await updateSubjectColor(entry.subjects?.id, colorHex);
    setSaving(false);
    if (result.success) {
      onColorChanged?.();
      onClose();
    } else {
      setError(result.message || "Failed to save color.");
    }
  }

  if (isColorMode) {
    return (
      <div ref={ref} className={`${styles.viewSchedulePop} ${styles.viewSchedulePopWide}`} style={{ top, left, position: "fixed" }}>
        <form onSubmit={handleSaveColor}>
          <p className={styles.venuePopTitle}>Change Subject Color</p>
          <p className={styles.venuePopSub}>
            Recolors {entry.subjects?.subject_code ?? "this subject"} everywhere it appears — every
            section and term, not just this one class.
          </p>
          <SubjectColorPicker value={colorHex} onChange={setColorHex} disabled={saving} />
          {error && <p className={styles.breakOptionsError}>{error}</p>}
          <div className={styles.breakOptionsActions}>
            <button type="button" className={styles.breakOptionsBtnSecondary} onClick={() => setMode("menu")} disabled={saving}>
              Back
            </button>
            <button type="submit" className={styles.breakOptionsBtnPrimary} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div ref={ref} className={styles.viewSchedulePop} style={{ top, left, position: "fixed" }}>
      <p className={styles.viewSchedulePopTitle}>View Schedule</p>
      <button
        type="button"
        className={styles.viewSchedulePopItem}
        onClick={() => onSelect(entry, "teacher")}
      >
        View Teacher Schedule
      </button>
      <button
        type="button"
        className={styles.viewSchedulePopItem}
        onClick={() => !roomDisabled && onSelect(entry, "room")}
        disabled={roomDisabled}
        title={roomDisabled ? "This subject has no room assigned" : undefined}
      >
        View Room Schedule
      </button>
      <button
        type="button"
        className={styles.viewSchedulePopItem}
        onClick={() => setMode("color")}
      >
        Change Subject Color
      </button>
    </div>
  );
}
