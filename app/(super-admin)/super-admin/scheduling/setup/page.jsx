import { getSetupPageData } from "./services/setupService";
import SetupFormWrapper from "./components/SetupFormWrapper";

export default async function SetupPage() {
  const { activeTerm, readiness, programs, sections, latestLog, initialWeeklyDays } = await getSetupPageData();

  return (
    <SetupFormWrapper
      activeTerm={activeTerm}
      readiness={readiness}
      programs={programs}
      sections={sections}
      latestLog={latestLog}
      initialWeeklyDays={initialWeeklyDays}
    />
  );
}
