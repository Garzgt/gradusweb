import { getVenues, getPrograms } from "./services/venueService";
import VenueList from "./components/VenueList";
import styles from "./page.module.css";

export default async function RoomsVenuesPage() {
  const [venues, programs] = await Promise.all([getVenues(), getPrograms()]);

  return (
    <div className={styles.page}>
      <VenueList venues={venues} programs={programs} />
    </div>
  );
}
