"use client";
import styles from "../page.module.css";
import { colorForSubject } from "./ScheduleBlock";

const DAY_LABEL = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };

function fmt12(timeStr) {
  if (!timeStr) return "—";
  const [hStr, mStr] = timeStr.split(":");
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${mStr} ${ampm}`;
}

export default function TeacherLoadTable({ entries }) {
  if (!entries || entries.length === 0) return null;

  return (
    <div className={styles.loadTableWrap}>
      <div className={styles.loadTableHeader}>
        <p className={styles.loadTableTitle}>Schedule Breakdown</p>
        <span className={styles.loadTableCount}>{entries.length} entries</span>
      </div>
      <table className={styles.loadTable}>
        <thead className={styles.loadTableHead}>
          <tr>
            <th>Subject</th>
            <th>Course Title</th>
            <th>Section</th>
            <th>Day</th>
            <th>Time</th>
            <th className={styles.loadTableCellRight}>Room</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const color = colorForSubject(entry.subjects);
            const hasConflict = entry.conflict_flag;
            return (
              <tr key={entry.id} className={styles.loadTableRow}>
                <td className={`${styles.loadTableCell} ${styles.loadTableCellMono}`}>
                  <span
                    className={styles.loadTableColorDot}
                    style={{ backgroundColor: color.bg }}
                  />
                  {entry.subjects?.subject_code ?? "—"}
                  {hasConflict && (
                    <span style={{ color: "#dc2626", marginLeft: 4, fontSize: "0.7rem", fontWeight: 700 }}>⚠</span>
                  )}
                </td>
                <td className={styles.loadTableCell}>{entry.subjects?.title ?? "—"}</td>
                <td className={`${styles.loadTableCell} ${styles.loadTableCellMono}`}>
                  {entry.sections?.section_code ?? "—"}
                </td>
                <td className={styles.loadTableCell}>{DAY_LABEL[entry.day_of_week] ?? "—"}</td>
                <td className={`${styles.loadTableCell} ${styles.loadTableCellMuted}`}>
                  {fmt12(entry.start_time)} – {fmt12(entry.end_time)}
                </td>
                <td className={`${styles.loadTableCell} ${styles.loadTableCellRight} ${styles.loadTableCellMuted}`}>
                  {entry.venues?.name ?? "TBA"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
