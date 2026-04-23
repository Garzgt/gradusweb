import { formatSubjectTypeLabel } from "../utils/subjectUtils";
import styles from "../page.module.css";

const TYPE_CLASS_BY_VALUE = {
  lecture_only: styles.typeLectureOnly,
  lecture_lab: styles.typeLectureLab,
  pe: styles.typePe,
  practicum: styles.typePracticum,
  ojt: styles.typeOjt,
  internship: styles.typeInternship,
  field_study: styles.typeFieldStudy,
  nstp: styles.typeNstp,
};

export default function SubjectTypeTag({ value }) {
  const typeClass = TYPE_CLASS_BY_VALUE[value] ?? styles.typeDefault;

  return <span className={`${styles.typeTag} ${typeClass}`}>{formatSubjectTypeLabel(value)}</span>;
}

