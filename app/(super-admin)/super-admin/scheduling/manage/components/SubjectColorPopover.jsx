"use client";
import { useEffect, useRef, useState } from "react";
import styles from "../page.module.css";
import SubjectColorPicker from "../../../curriculum/subjects/components/SubjectColorPicker";
import { normalizeHexColor } from "../../../curriculum/subjects/utils/subjectUtils";
import { updateSubjectColor } from "../actions/manageActions";

// Opened by right-clicking a Course Code cell in CourseTable.jsx (the
// course-list table under the main timetable) — same
// updateSubjectColor action and SubjectColorPicker UI as the eye-icon
// menu's own "Change Subject Color" (ViewSchedulePopover.jsx), just a
// second, simpler entry point: a course-list row has no single placed
// entry/teacher/room to anchor a view-schedule menu to, so this skips
// straight to the picker instead of sharing that popover's menu mode.
//
// state: { subject, rect } | null
export default function SubjectColorPopover({ state, onClose, onChanged }) {
  const ref = useRef(null);
  const [colorHex, setColorHex] = useState("#3B82F6");
  const [error, setError]       = useState("");
  const [saving, setSaving]     = useState(false);

  useEffect(() => {
    if (!state) return;
    setError("");
    setColorHex(normalizeHexColor(state.subject?.color_hex));
  }, [state?.subject?.id]);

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

  // `rect` is captured once, at the moment of the right-click — this
  // popover is `position: fixed`, so it stays frozen at that screen
  // position regardless of what scrolls underneath it. Without this, a
  // scroll (course table's own scroll container, or the page) leaves the
  // popover and its arrow pointing at empty space or the wrong row
  // instead of the one it was opened for. Closing on scroll is simpler and
  // more robust than re-tracking the row's live position; capture phase so
  // it catches a scroll on any nested scrollable ancestor, not just the
  // window itself (scroll doesn't bubble like most events, but it does
  // still pass through the capture phase).
  useEffect(() => {
    if (!state) return;
    function handler() { onClose(); }
    window.addEventListener("scroll", handler, true);
    return () => window.removeEventListener("scroll", handler, true);
  }, [state, onClose]);

  if (!state) return null;
  const { subject, rect } = state;
  const top  = Math.min(rect.top, window.innerHeight - 360);
  // Opens to the RIGHT of the clicked cell, not anchored at its own left
  // edge — the Course Code column is wide, so anchoring at rect.left would
  // open the popover directly over that same column (and the rows below
  // it) instead of beside it. Falls back to the left side only if there's
  // truly no room on the right (a very narrow viewport).
  const opensRight = rect.right + 8 + 236 <= window.innerWidth;
  const left = opensRight ? rect.right + 8 : Math.max(8, rect.left - 236 - 8);

  // Arrow pointing back at the exact row that was right-clicked — with the
  // popover opened beside the table rather than over it (see `left`
  // above), which row it belongs to is otherwise only implied by rough
  // vertical position. Aligned to the row's own vertical center, clamped
  // to stay inside the popover's own body instead of drifting off the top
  // or bottom edge when `top` above got pushed to fit the viewport.
  const arrowTop = Math.max(20, Math.min((rect.top + rect.height / 2) - top, 340));

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const result = await updateSubjectColor(subject.id, colorHex);
    setSaving(false);
    if (result.success) {
      onChanged?.();
      onClose();
    } else {
      setError(result.message || "Failed to save color.");
    }
  }

  return (
    <div ref={ref} className={`${styles.viewSchedulePop} ${styles.viewSchedulePopWide}`} style={{ top, left, position: "fixed" }}>
      <div
        className={opensRight ? styles.subjectColorPopoverArrowLeft : styles.subjectColorPopoverArrowRight}
        style={{ top: arrowTop }}
      />
      <form onSubmit={handleSave}>
        <p className={styles.venuePopTitle}>Change Subject Color</p>
        <p className={styles.venuePopSub}>
          Recolors {subject.subject_code ?? "this subject"} everywhere it&apos;s used — every
          section and term, not just this course list.
        </p>
        <SubjectColorPicker value={colorHex} onChange={setColorHex} disabled={saving} />
        {error && <p className={styles.breakOptionsError}>{error}</p>}
        <div className={styles.breakOptionsActions}>
          <button type="button" className={styles.breakOptionsBtnSecondary} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className={styles.breakOptionsBtnPrimary} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
