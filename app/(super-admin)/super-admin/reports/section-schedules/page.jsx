import { getSectionScheduleReportData } from "./services/sectionScheduleReportService";
import SectionScheduleReport from "./components/SectionScheduleReport";

export default async function SectionSchedulesPage() {
  const { activeTerm, programs, sections, totalEntries } =
    await getSectionScheduleReportData();

  return (
    <SectionScheduleReport
      activeTerm={activeTerm}
      programs={programs}
      sections={sections}
      totalEntries={totalEntries}
    />
  );
}
