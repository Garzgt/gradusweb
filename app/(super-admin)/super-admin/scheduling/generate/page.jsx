import { getGeneratePageData } from "./services/generateService";
import GeneratePanelWrapper from "./components/GeneratePanelWrapper";

export default async function GeneratePage({ searchParams }) {
  const { scope, mode, strategy, programId, sectionId, notes } = await searchParams;

  const { activeTerm, recentLogs, selectedProgram, selectedSection } =
    await getGeneratePageData({ programId, sectionId });

  return (
    <GeneratePanelWrapper
      activeTerm={activeTerm}
      recentLogs={recentLogs}
      scope={scope ?? "full"}
      mode={mode ?? "full"}
      strategy={strategy ?? null}
      programId={programId ?? null}
      sectionId={sectionId ?? null}
      notes={notes ?? ""}
      selectedProgram={selectedProgram}
      selectedSection={selectedSection}
    />
  );
}
