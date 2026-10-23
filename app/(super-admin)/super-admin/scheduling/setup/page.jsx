import { getSetupPageData } from "./services/setupService";
import SetupFormWrapper from "./components/SetupFormWrapper";

export default async function SetupPage() {
  const {
    activeTerm, readiness, programs, sections, latestLog,
    initialWeeklyDays, initialGenerationEndTime, initialIgnoreTeacherWindowEnd,
    initialEarlyDayCutoffEnabled, initialEarlyDayCutoffTime,
  } = await getSetupPageData();

  return (
    <SetupFormWrapper
      activeTerm={activeTerm}
      readiness={readiness}
      programs={programs}
      sections={sections}
      latestLog={latestLog}
      initialWeeklyDays={initialWeeklyDays}
      initialGenerationEndTime={initialGenerationEndTime}
      initialIgnoreTeacherWindowEnd={initialIgnoreTeacherWindowEnd}
      initialEarlyDayCutoffEnabled={initialEarlyDayCutoffEnabled}
      initialEarlyDayCutoffTime={initialEarlyDayCutoffTime}
    />
  );
}
