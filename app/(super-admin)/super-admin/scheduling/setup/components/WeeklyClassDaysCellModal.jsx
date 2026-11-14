"use client";
import { useEffect, useRef, useState } from "react";
import styles from "../page.module.css";
import { updateSectionAction } from "../../../sections/actions/sectionActions";

const DAY_OPTIONS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

// Opened by clicking a Weekly Class Days cell (see WeeklyClassDays.jsx) —
// one place to set that program+year's weekly days target AND manage every
// one of its sections' own blocked days, since the two settings directly
// constrain each other (a section can't block more days than 6 minus the
// target without making the target unreachable for it — see
// sectionActions.js's matching server-side check). Each section row
// auto-saves on its own, debounced, through the exact same
// updateSectionAction the Sections page's own form uses.
export default function WeeklyClassDaysCellModal({
  program, year, termId, value, onStep, onInput, isSavingWeeklyDays, minDays, maxDays, effectiveMax,
  sections, onSectionBlockedDaysSaved, onClose,
}) {
  // Which sections currently have an in-flight (or still-debouncing) block-
  // days save — reported up by each SectionBlockDaysRow via onSavingChange,
  // so this one modal can show a single combined status instead of the
  // admin having to scan every row to tell if everything's actually saved.
  const [savingSectionIds, setSavingSectionIds] = useState(() => new Set());

  function handleRowSavingChange(sectionId, isSaving) {
    setSavingSectionIds((prev) => {
      const next = new Set(prev);
      if (isSaving) next.add(sectionId); else next.delete(sectionId);
      return next;
    });
  }

  const isSavingAnything = isSavingWeeklyDays || savingSectionIds.size > 0;

  // Deliberately NO outside-click-to-close here (unlike most other
  // popovers in this app) — section rows auto-save individually with their
  // own ~500ms debounce, so an accidental click on the backdrop while a
  // save is still pending would close the modal mid-save. Escape and the
  // explicit X button are the only ways out.
  useEffect(() => {
    function handler(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const isEmpty = value === "";
  // null = no restriction, same convention as everywhere else in this
  // feature — a blank weekly days target puts no ceiling on blocked days.
  const maxBlockablePerSection = isEmpty ? null : maxDays - value;

  return (
    <div className={styles.wcdModalOverlay}>
      <div className={styles.wcdModal}>
        <div className={styles.wcdModalHeader}>
          <div className={styles.wcdModalHeaderLeft}>
            <span className={styles.wcdModalHeaderIcon}>
              <CalendarIcon />
            </span>
            <div className={styles.wcdModalHeaderText}>
              <p className={styles.wcdModalKicker}>Weekly Class Days</p>
              {/* Short and fixed-width (code + year) so the header never
                  wraps — the full program name, which can run long (e.g.
                  "Bachelor of Science in Hospitality Management"), is a
                  smaller secondary line below instead of fighting for
                  space in the big bold title. */}
              <h3 className={styles.wcdModalTitle}>
                {program.code}
                <span className={styles.wcdModalTitleYear}>Year {year}</span>
              </h3>
              <p className={styles.wcdModalSub}>{program.name}</p>
            </div>
          </div>
          <button type="button" className={styles.wcdModalCloseBtn} onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        {/* One combined status for everything in this modal — the weekly
            days value (isSavingWeeklyDays, from SetupForm.jsx's own
            debounced save) AND every section row's own debounced save
            below, so the admin never has to scan each row individually to
            know whether their edits actually landed. */}
        <div className={`${styles.wcdModalStatusBar} ${isSavingAnything ? styles.wcdModalStatusSaving : styles.wcdModalStatusSaved}`}>
          {isSavingAnything ? (
            <>
              <span className={styles.wcdModalStatusSpinner} aria-hidden="true" />
              Saving changes…
            </>
          ) : (
            <>
              <CheckIcon />
              All changes saved
            </>
          )}
        </div>

        <div className={styles.wcdModalBody}>
          <div className={styles.wcdModalStepperSection}>
            <label className={styles.wcdModalStepperLabel}>Weekly Class Days</label>
            <div className={`${styles.wcdStepper} ${styles.wcdStepperLg}`}>
              <button
                type="button"
                className={styles.wcdStepBtn}
                onClick={() => onStep(-1)}
                disabled={isEmpty}
                aria-label="Decrease"
              >
                −
              </button>
              <input
                type="number"
                className={`${styles.wcdInput} ${isEmpty ? styles.wcdInputEmpty : ""}`}
                value={value}
                min={minDays}
                max={effectiveMax}
                placeholder="—"
                onChange={(e) => onInput(e.target.value)}
                aria-label={`${program.code} Year ${year} weekly class days`}
              />
              <button
                type="button"
                className={styles.wcdStepBtn}
                onClick={() => onStep(1)}
                disabled={!isEmpty && value >= effectiveMax}
                aria-label="Increase"
              >
                +
              </button>
            </div>
            <p className={styles.wcdModalStepperHint}>
              {isEmpty
                ? "No restriction — the scheduler chooses freely."
                : `Sections below can block up to ${maxBlockablePerSection} day${maxBlockablePerSection === 1 ? "" : "s"} each, so this target stays reachable.`}
            </p>
          </div>

          <div className={styles.wcdModalSections}>
            <p className={styles.wcdModalSectionsTitle}>
              Sections in {program.code} Year {year}
            </p>
            <div className={styles.wcdModalReminder}>
              <WarnIcon />
              Blocking a day removes it completely from that section&apos;s schedule. Blocking too
              many days can make one of its subjects impossible to place, leaving it unscheduled.
            </div>
            {sections.length === 0 ? (
              <p className={styles.wcdModalEmpty}>No sections yet for this program and year.</p>
            ) : (
              <div className={styles.wcdSectionList}>
                {sections.map((s) => (
                  <SectionBlockDaysRow
                    key={s.id}
                    section={s}
                    termId={termId}
                    maxBlockable={maxBlockablePerSection}
                    onSaved={onSectionBlockedDaysSaved}
                    onSavingChange={handleRowSavingChange}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// One section's own blocked-days editor, with its own local state and
// debounced auto-save — kept separate per row so toggling one section's
// pills can never interfere with another's in-flight save.
function SectionBlockDaysRow({ section, termId, maxBlockable, onSaved, onSavingChange }) {
  const [blockedDays, setBlockedDays] = useState(section.blocked_days ?? []);
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    setBlockedDays(section.blocked_days ?? []);
  }, [section.id]);

  // Clears this row out of the modal's combined savingSectionIds set if it
  // ever unmounts mid-debounce/mid-save (e.g. the admin closes the modal),
  // so a stray entry can't permanently stick the status bar on "Saving…".
  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    onSavingChange?.(section.id, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scheduleSave(nextBlockedDays) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    // Marked as saving immediately (not just once the network call starts)
    // so the status bar reflects a pending debounced change right away,
    // same reasoning as SetupForm.jsx's own isSavingWeeklyDays.
    setSaving(true);
    onSavingChange?.(section.id, true);
    debounceRef.current = setTimeout(async () => {
      setError(null);
      const result = await updateSectionAction(section.id, {
        term_id:    termId,
        program_id: section.program_id,
        year_level: section.year_level,
        semester:   section.semester,
        blocked_days: nextBlockedDays,
      });
      setSaving(false);
      onSavingChange?.(section.id, false);
      if (result.success) {
        onSaved(section.id, nextBlockedDays);
      } else {
        setError(result.message || "Failed to save.");
        setBlockedDays(section.blocked_days ?? []); // revert to last known-good
      }
    }, 500);
  }

  function toggleDay(day) {
    const isBlocked = blockedDays.includes(day);
    // Safety net matching the pill's own `disabled` state below.
    if (!isBlocked && maxBlockable != null && blockedDays.length >= maxBlockable) return;
    const next = isBlocked
      ? blockedDays.filter((d) => d !== day)
      : [...blockedDays, day].sort((a, b) => a - b);
    setBlockedDays(next);
    setError(null);
    scheduleSave(next);
  }

  return (
    <div className={styles.wcdSectionRow}>
      <div className={styles.wcdSectionRowHead}>
        <span className={styles.wcdSectionCode}>{section.section_code}</span>
        <span className={styles.wcdSectionCount}>
          {blockedDays.length}{maxBlockable != null ? ` / ${maxBlockable}` : ""} blocked
        </span>
        {saving && <span className={styles.wcdSectionSaving}>Saving…</span>}
      </div>
      <div className={styles.wcdSectionDays}>
        {DAY_OPTIONS.map((d) => {
          const isBlocked = blockedDays.includes(d.value);
          const atCap = !isBlocked && maxBlockable != null && blockedDays.length >= maxBlockable;
          return (
            <button
              key={d.value}
              type="button"
              className={`${styles.wcdDayPill} ${isBlocked ? styles.wcdDayPillActive : ""}`}
              onClick={() => toggleDay(d.value)}
              disabled={atCap}
              title={atCap ? `Already at the max of ${maxBlockable} blocked day${maxBlockable === 1 ? "" : "s"}` : undefined}
            >
              {d.label}
            </button>
          );
        })}
      </div>
      {error && <p className={styles.wcdSectionError}>{error}</p>}
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}
