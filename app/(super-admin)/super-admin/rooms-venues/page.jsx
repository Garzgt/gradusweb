import { getVenues } from "./services/venueService";
import VenueList from "./components/VenueList";
import styles from "./page.module.css";

export default async function RoomsVenuesPage() {
  const venues = await getVenues();

  return (
    <div className={styles.page}>
      <VenueList venues={venues} />
    </div>
  );
}
