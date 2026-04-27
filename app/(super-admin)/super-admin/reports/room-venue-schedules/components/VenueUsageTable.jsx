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

export default function VenueUsageTable({ entries }) {
  if (!entries || entries.length === 0) return null;

  return (
    <div className={styles.usageTableWrap}>
      <div className={styles.usageTableHeader}>
        <p className={styles.usageTableTitle}>Usage Breakdown</p>
        <span className={styles.usageTableCount}>{entries.length} entries</span>
      </div>
      <table className={styles.usageTable}>
        <thead className={styles.usageTableHead}>
          <tr>
            <th>Subject</th>
            <th>Course Title</th>
            <th>Section</th>
            <th>Teacher</th>
            <th>Day</th>
            <th className={styles.usageTableCellRight}>Time</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const color       = colorForSubject(entry.subjects);
            const hasConflict = entry.conflict_flag;
            const teacherName = entry.teachers
              ? `${entry.teachers.last_name}, ${entry.teachers.first_name}`
              : "TBA";
            return (
              <tr key={entry.id} className={styles.usageTableRow}>
                <td className={`${styles.usageTableCell} ${styles.usageTableCellMono}`}>
                  <span
                    className={styles.usageColorDot}
                    style={{ backgroundColor: color.bg }}
                  />
                  {entry.subjects?.subject_code ?? "—"}
                  {hasConflict && (
                    <span style={{ color: "#dc2626", marginLeft: 4, fontSize: "0.7rem", fontWeight: 700 }}>⚠</span>
                  )}
                </td>
                <td className={styles.usageTableCell}>{entry.subjects?.title ?? "—"}</td>
                <td className={`${styles.usageTableCell} ${styles.usageTableCellMono}`}>
                  {entry.sections?.section_code ?? "—"}
                </td>
                <td className={`${styles.usageTableCell} ${styles.usageTableCellMuted}`}>{teacherName}</td>
                <td className={styles.usageTableCell}>{DAY_LABEL[entry.day_of_week] ?? "—"}</td>
                <td className={`${styles.usageTableCell} ${styles.usageTableCellRight} ${styles.usageTableCellMuted}`}>
                  {fmt12(entry.start_time)} – {fmt12(entry.end_time)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
