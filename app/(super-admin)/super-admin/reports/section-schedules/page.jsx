import { getSectionScheduleReportData } from "./services/sectionScheduleReportService";
import SectionScheduleReport from "./components/SectionScheduleReport";

export default async function SectionSchedulesPage() {
  const { activeTerm, programs, sections, totalEntries, dayEndTime, dayStartTime, gridHourlyView } =
    await getSectionScheduleReportData();

  return (
    <SectionScheduleReport
      activeTerm={activeTerm}
      programs={programs}
      sections={sections}
      totalEntries={totalEntries}
      dayEndTime={dayEndTime}
      dayStartTime={dayStartTime}
      gridHourlyView={gridHourlyView}
    />
  );
}
