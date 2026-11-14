"use client";
import { useState } from "react";
import styles from "../page.module.css";
import WeeklyClassDaysCellModal from "./WeeklyClassDaysCellModal";

const YEAR_LEVELS = [1, 2, 3, 4];
const MIN_DAYS = 1;
const MAX_DAYS = 6;

// Each program+year cell is now just a clean display (value + a small warn
// dot when an existing section constrains it) — all the actual editing,
// for both the weekly days value AND that program+year's sections' own
// block days, lives in WeeklyClassDaysCellModal.jsx, opened by clicking
// the cell. Replaces the old inline stepper + text "max N" note, which
// worked but read as cluttered/cramped for what's really two related
// settings crammed into one tiny table cell.
export default function WeeklyClassDays({ programs, value, onChange, isSavingWeeklyDays, blockDayCeilings, sections, termId, onSectionBlockedDaysSaved }) {
  const [openCell, setOpenCell] = useState(null); // { programId, year } | null

  function get(programId, year) {
    const v = value?.[programId]?.[year];
    return v === undefined || v === null ? "" : v;
  }

  // An already-saved section's own blocked_days can force a tighter ceiling
  // than the flat 6-day week — see SetupForm.jsx's computeSectionBlockDayCeilings
  // for the full reasoning. null means no existing section constrains this
  // cell, same as "no restriction."
  function ceilingFor(programId, year) {
    return blockDayCeilings?.[programId]?.[year] ?? null;
  }

  function effectiveMax(programId, year) {
    const c = ceilingFor(programId, year);
    return c ? Math.min(MAX_DAYS, c.ceiling) : MAX_DAYS;
  }

  function set(programId, year, days) {
    onChange({
      ...value,
      [programId]: {
        ...(value?.[programId] ?? {}),
        [year]: days,
      },
    });
  }

  function handleStep(programId, year, delta) {
    const cur = get(programId, year);
    const max = effectiveMax(programId, year);
    if (cur === "") {
      if (delta > 0) set(programId, year, MIN_DAYS);
    } else {
      const next = cur + delta;
      if (next < MIN_DAYS) {
        // [-] at 1 clears the restriction
        const updated = { ...value };
        const prog = { ...(updated[programId] ?? {}) };
        delete prog[year];
        updated[programId] = prog;
        onChange(updated);
      } else if (next <= max) {
        set(programId, year, next);
      }
    }
  }

  function handleInput(programId, year, raw) {
    if (raw === "") {
      const updated = { ...value };
      const prog = { ...(updated[programId] ?? {}) };
      delete prog[year];
      updated[programId] = prog;
      onChange(updated);
      return;
    }
    const n = parseInt(raw, 10);
    if (!isNaN(n) && n >= MIN_DAYS && n <= effectiveMax(programId, year)) {
      set(programId, year, n);
    }
  }

  if (!programs.length) {
    return (
      <p className={styles.wcdEmpty}>
        No programs found. Add programs first to configure class days.
      </p>
    );
  }

  const openProgram = openCell ? programs.find((p) => p.id === openCell.programId) : null;

  return (
    <div className={styles.wcdWrap}>
      <div className={styles.wcdScroll}>
        <table className={styles.wcdTable}>
          <thead>
            <tr>
              <th className={styles.wcdThProgram}>Program</th>
              {YEAR_LEVELS.map((y) => (
                <th key={y} className={styles.wcdThYear}>Year {y}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {programs.map((prog) => (
              <tr key={prog.id} className={styles.wcdRow}>
                <td className={styles.wcdTdProgram}>
                  <span className={styles.wcdProgCode}>{prog.code}</span>
                  <span className={styles.wcdProgName}>{prog.name}</span>
                </td>
                {YEAR_LEVELS.map((yr) => {
                  const cur = get(prog.id, yr);
                  const isEmpty = cur === "";
                  const ceiling = ceilingFor(prog.id, yr);
                  const isConstrained = !!ceiling && ceiling.ceiling < MAX_DAYS;
                  return (
                    <td key={yr} className={styles.wcdTdYear}>
                      <button
                        type="button"
                        className={`${styles.wcdCell} ${isEmpty ? styles.wcdCellEmpty : ""} ${isConstrained ? styles.wcdCellWarn : ""}`}
                        onClick={() => setOpenCell({ programId: prog.id, year: yr })}
                        title={isConstrained
                          ? `Section ${ceiling.sectionCode} already blocks ${ceiling.blockedCount} day${ceiling.blockedCount === 1 ? "" : "s"} — click for details`
                          : "Click to edit"}
                      >
                        {isConstrained && <span className={styles.wcdCellWarnDot} aria-hidden="true" />}
                        <span className={styles.wcdCellValue}>{isEmpty ? "—" : cur}</span>
                        <span className={styles.wcdCellLabel}>{isEmpty ? "no limit" : `day${cur === 1 ? "" : "s"}/wk`}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.wcdHint}>
        Click a cell to set its weekly class days and manage that program and year&apos;s
        sections&apos; blocked days together. Blank (—) means no restriction.
      </p>

      {openCell && openProgram && (
        <WeeklyClassDaysCellModal
          program={openProgram}
          year={openCell.year}
          termId={termId}
          value={get(openCell.programId, openCell.year)}
          onStep={(delta) => handleStep(openCell.programId, openCell.year, delta)}
          onInput={(raw) => handleInput(openCell.programId, openCell.year, raw)}
          isSavingWeeklyDays={isSavingWeeklyDays}
          minDays={MIN_DAYS}
          maxDays={MAX_DAYS}
          effectiveMax={effectiveMax(openCell.programId, openCell.year)}
          sections={(sections ?? []).filter(
            (s) => s.program_id === openCell.programId && Number(s.year_level) === openCell.year
          )}
          onSectionBlockedDaysSaved={onSectionBlockedDaysSaved}
          onClose={() => setOpenCell(null)}
        />
      )}
    </div>
  );
}
