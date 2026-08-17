"use client";
import styles from "../page.module.css";

const TYPE_LABELS = {
  teacher_overlap:          "Teacher Overlap",
  room_overlap:             "Room Overlap",
  section_overlap:          "Section Overlap",
  venue_mismatch:           "Venue Mismatch",
  venue_program_restriction:"Venue Restriction",
  saturday_violation:       "Blocked Day Violation",
  other:                    "Other",
};

export default function ConflictTypeTag({ type }) {
  return (
    <span className={styles.typeTag}>
      {TYPE_LABELS[type] ?? type}
    </span>
  );
}
