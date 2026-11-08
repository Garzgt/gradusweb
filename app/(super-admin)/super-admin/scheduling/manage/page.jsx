import { getManagePageData } from "./services/manageService";
import ManagePanelWrapper from "./components/ManagePanelWrapper";

export default async function ManagePage() {
  const { activeTerm, programs, sections, totalEntries, totalConflicts, dayEndTime, dayStartTime, generationEndTime, displayDayStartTime, displayDayEndTime, gridHourlyView } =
    await getManagePageData();

  return (
    <ManagePanelWrapper
      activeTerm={activeTerm}
      programs={programs}
      sections={sections}
      totalEntries={totalEntries}
      totalConflicts={totalConflicts}
      dayEndTime={dayEndTime}
      dayStartTime={dayStartTime}
      generationEndTime={generationEndTime}
      displayDayStartTime={displayDayStartTime}
      displayDayEndTime={displayDayEndTime}
      gridHourlyView={gridHourlyView}
    />
  );
}
