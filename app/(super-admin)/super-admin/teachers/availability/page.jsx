import { getTeachersSimple, getTerms, getAllAvailability, getAllBreaks, getProgramsSimple } from "./services/availabilityService";
import { getGenerationDayStartTime } from "../../../../../lib/schedulingHours.js";
import AvailabilityGrid from "./components/AvailabilityGrid";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function TeachersAvailabilityPage() {
  const [teachers, terms, availability, breaks, programs, generationStartTime] = await Promise.all([
    getTeachersSimple(),
    getTerms(),
    getAllAvailability(),
    getAllBreaks(),
    getProgramsSimple(),
    getGenerationDayStartTime(),
  ]);

  return (
    <div className={styles.page}>
      <AvailabilityGrid teachers={teachers} terms={terms} availability={availability} breaks={breaks} programs={programs} generationStartTime={generationStartTime} />
    </div>
  );
}
