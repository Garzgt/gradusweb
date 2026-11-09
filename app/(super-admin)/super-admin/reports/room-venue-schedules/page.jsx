import { getVenueScheduleReportData } from "./services/venueScheduleReportService";
import VenueScheduleReport from "./components/VenueScheduleReport";

export default async function RoomVenueSchedulesPage() {
  const { activeTerm, venues, totalEntries, dayEndTime, dayStartTime, gridHourlyView } =
    await getVenueScheduleReportData();

  return (
    <VenueScheduleReport
      activeTerm={activeTerm}
      venues={venues}
      totalEntries={totalEntries}
      dayEndTime={dayEndTime}
      dayStartTime={dayStartTime}
      gridHourlyView={gridHourlyView}
    />
  );
}
