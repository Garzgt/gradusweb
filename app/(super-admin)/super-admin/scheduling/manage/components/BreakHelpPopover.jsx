"use client";
import { useEffect, useRef } from "react";
import styles from "../page.module.css";

// Static guide, no data fetch — opened from the Teacher Schedule modal
// header's own "?" button (teacher mode only; see ViewScheduleModal.jsx).
// Same anchored-rect popover shell (venuePop*) as TeacherSwitchPopover.jsx,
// just filled with a plain numbered walkthrough instead of a picker list.
const STEPS = [
  "Double click an empty cell to start a break.",
  "Click a later cell on the same day to set the end time. It saves right away, no extra button to press.",
  "Press Esc or right click any time before that second click to cancel.",
  "Drag an existing break block to move it to a new time on the same day.",
  "Click the small trash icon on a break block to delete it.",
  "A break can only be added on a day the teacher already has availability set up on Teachers > Availability.",
];

export default function BreakHelpPopover({ state, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  useEffect(() => {
    function handler(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!state) return null;

  // Anchored below-and-right-aligned on the trigger button's own rect,
  // clamped to the viewport — same positioning math as TeacherSwitchPopover.
  const { rect } = state;
  const POPOVER_WIDTH = 300;
  const top  = Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 8));
  const left = Math.max(8, Math.min(rect.right - POPOVER_WIDTH, window.innerWidth - POPOVER_WIDTH - 8));

  return (
    <div ref={ref} className={styles.venuePop} style={{ top, left, position: "fixed", width: POPOVER_WIDTH }}>
      <div className={styles.venuePopHeader}>
        <p className={styles.venuePopTitle}>Adding Break Time</p>
        <p className={styles.venuePopSub}>How to mark a break on this schedule</p>
      </div>
      <ol className={styles.breakHelpList}>
        {STEPS.map((text, i) => (
          <li key={i} className={styles.breakHelpStep}>
            <span className={styles.breakHelpStepNum}>{i + 1}</span>
            <span className={styles.breakHelpStepText}>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
