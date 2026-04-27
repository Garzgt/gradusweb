"use client";
import styles from "../page.module.css";
import { colorFor } from "./ScheduleBlock";

function unitsLabel(subject) {
  if (!subject) return "—";
  const lec = Number(subject.lec_units ?? 0);
  const lab = Number(subject.lab_units  ?? 0);
  if (lab > 0) return `${lec}(${lab})`;
  return String(subject.credit_units ?? lec);
}

export default function CourseTable({ subjects, entries }) {
  if (!subjects || subjects.length === 0) return null;

  const scheduledIds = new Set(entries.map((e) => e.subject_id));

  const totalUnits = subjects.reduce((sum, s) => sum + Number(s.credit_units ?? 0), 0);

  return (
    <div className={styles.courseTableWrap}>
      <table className={styles.courseTable}>
        <thead>
          <tr>
            <th className={styles.ctHead} style={{ width: "140px" }}>Course Code</th>
            <th className={styles.ctHead}>Course Title</th>
            <th className={styles.ctHead} style={{ width: "130px", textAlign: "center" }}>
              Lec / (Lab) Units
            </th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((subject) => {
            const isScheduled = scheduledIds.has(subject.id);
            const color = isScheduled ? colorFor(subject.id) : null;
            return (
              <tr key={subject.id} className={styles.ctRow}>
                <td className={styles.ctCode}>
                  <span
                    className={styles.ctCodeBadge}
                    style={
                      color
                        ? { backgroundColor: color.bg, borderColor: color.border, color: color.text }
                        : {}
                    }
                  >
                    {subject.subject_code}
                  </span>
                </td>
                <td className={styles.ctTitle}>{subject.title}</td>
                <td className={styles.ctUnits}>{unitsLabel(subject)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className={styles.ctFootRow}>
            <td colSpan={2} className={styles.ctFootLabel}>Total</td>
            <td className={styles.ctFootTotal}>{totalUnits}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
