"use client";
import styles from "../page.module.css";
import { colorForSubject } from "./ScheduleBlock";

function unitsLabel(subject) {
  if (!subject) return "—";
  const lec = Number(subject.lec_units ?? 0);
  const lab = Number(subject.lab_units  ?? 0);
  if (lab > 0) return `${lec}(${lab})`;
  return String(subject.credit_units ?? lec);
}

export default function CourseTable({ subjects, entries }) {
  if (!subjects || subjects.length === 0) {
    return (
      <div className={styles.emptyCard}>
        <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
        </div>
        <p className={styles.emptyTitle}>No courses to display</p>
        <p className={styles.emptySub}>
          No active subjects match this section curriculum version, year level, and semester.
        </p>
      </div>
    );
  }

  const scheduledIds = new Set(entries.map((e) => e.subject_id));

  const totalUnits = subjects.reduce((sum, s) => sum + Number(s.credit_units ?? 0), 0);

  return (
    <div className={styles.courseTableWrap}>
      <table className={styles.courseTable}>
        <thead>
          <tr>
            <th className={`${styles.ctHead} ${styles.ctHeadCode}`}>Course Code</th>
            <th className={styles.ctHead}>Course Title</th>
            <th className={`${styles.ctHead} ${styles.ctHeadUnits}`}>Lec/ (Lab) Units</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((subject) => {
            const isScheduled = scheduledIds.has(subject.id);
            const color = isScheduled ? colorForSubject(subject) : null;

            return (
              <tr key={subject.id} className={styles.ctRow}>
                <td
                  className={styles.ctCode}
                  style={
                    color
                      ? { backgroundColor: color.bg, color: "#111111" }
                      : undefined
                  }
                >
                  {subject.subject_code}
                </td>
                <td className={styles.ctTitle}>{subject.title}</td>
                <td className={styles.ctUnits}>{unitsLabel(subject)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className={styles.ctFootRow}>
            <td colSpan={2} className={styles.ctFootSpacer} />
            <td className={styles.ctFootTotal}>{totalUnits}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
