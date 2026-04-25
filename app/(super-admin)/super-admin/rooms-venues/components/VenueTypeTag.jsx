import styles from "../page.module.css";
import { getVenueTypeLabel } from "../utils/venueUtils";

export default function VenueTypeTag({ venueType }) {
  const tagClass = {
    lecture: styles.typeTagLecture,
    lab: styles.typeTagLab,
    open_area: styles.typeTagOpenArea,
    off_campus: styles.typeTagOffCampus,
  }[venueType] ?? styles.typeTagDefault;

  return (
    <span className={`${styles.typeTag} ${tagClass}`}>
      {getVenueTypeLabel(venueType)}
    </span>
  );
}
