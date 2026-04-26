import { getHistoryPageData } from "./services/historyService";
import HistoryPanelWrapper from "./components/HistoryPanelWrapper";

export default async function HistoryPage() {
  const { activeTerm, generationLogs } = await getHistoryPageData();
  const isLocked = activeTerm?.is_locked ?? false;

  return (
    <HistoryPanelWrapper
      activeTerm={activeTerm}
      generationLogs={generationLogs}
      isLocked={isLocked}
    />
  );
}
