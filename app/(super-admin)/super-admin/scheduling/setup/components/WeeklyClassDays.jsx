"use client";
import styles from "../page.module.css";

const YEAR_LEVELS = [1, 2, 3, 4];
const MIN_DAYS = 1;
const MAX_DAYS = 6;

export default function WeeklyClassDays({ programs, value, onChange }) {
  function get(programId, year) {
    const v = value?.[programId]?.[year];
    return v === undefined || v === null ? "" : v;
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
      } else if (next <= MAX_DAYS) {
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
    if (!isNaN(n) && n >= MIN_DAYS && n <= MAX_DAYS) {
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
                  return (
                    <td key={yr} className={styles.wcdTdYear}>
                      <div className={styles.wcdStepper}>
                        <button
                          type="button"
                          className={styles.wcdStepBtn}
                          onClick={() => handleStep(prog.id, yr, -1)}
                          disabled={isEmpty}
                          aria-label={`Decrease Year ${yr}`}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          className={`${styles.wcdInput} ${isEmpty ? styles.wcdInputEmpty : ""}`}
                          value={cur}
                          min={MIN_DAYS}
                          max={MAX_DAYS}
                          placeholder="—"
                          onChange={(e) => handleInput(prog.id, yr, e.target.value)}
                          aria-label={`${prog.code} Year ${yr} class days`}
                        />
                        <button
                          type="button"
                          className={styles.wcdStepBtn}
                          onClick={() => handleStep(prog.id, yr, 1)}
                          disabled={!isEmpty && cur >= MAX_DAYS}
                          aria-label={`Increase Year ${yr}`}
                        >
                          +
                        </button>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.wcdHint}>
        Blank (—) means no restriction — the scheduler chooses freely. Valid range: 1–6 days (Mon–Sat).
        Press <kbd className={styles.wcdKbd}>−</kbd> at day 1 to clear a restriction.
      </p>
    </div>
  );
}
