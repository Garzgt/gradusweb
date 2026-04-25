import { getTeachersSimple, getTerms, getAllAvailability } from "./services/availabilityService";
import AvailabilityGrid from "./components/AvailabilityGrid";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function TeachersAvailabilityPage() {
  const [teachers, terms, availability] = await Promise.all([
    getTeachersSimple(),
    getTerms(),
    getAllAvailability(),
  ]);

  return (
    <div className={styles.page}>
      <AvailabilityGrid teachers={teachers} terms={terms} availability={availability} />
    </div>
  );
}
