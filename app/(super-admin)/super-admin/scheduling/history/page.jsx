import { getHistoryPageData } from "./services/historyService";
import HistoryPanelWrapper from "./components/HistoryPanelWrapper";

export default async function HistoryPage() {
  const { activeTerm, generationLogs, isPublished } = await getHistoryPageData();

  return (
    <HistoryPanelWrapper
      activeTerm={activeTerm}
      generationLogs={generationLogs}
      isPublished={isPublished}
    />
  );
}
