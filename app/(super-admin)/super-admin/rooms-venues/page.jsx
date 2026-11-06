import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getVenues, getPrograms } from "./services/venueService";
import VenueList from "./components/VenueList";
import styles from "./page.module.css";

async function getActiveTerm() {
  const { data } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_summer")
    .eq("is_active", true)
    .in("semester", [1, 2])
    .maybeSingle();
  return data ?? null;
}

export default async function RoomsVenuesPage() {
  const activeTerm = await getActiveTerm();
  const termId = activeTerm?.id ?? null;

  const [venues, programs] = await Promise.all([getVenues(termId), getPrograms()]);

  return (
    <div className={styles.page}>
      <VenueList venues={venues} programs={programs} activeTerm={activeTerm} />
    </div>
  );
}
