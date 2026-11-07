import { getConflictsPageData } from "./services/conflictService";
import ConflictsPanelWrapper from "./components/ConflictsPanelWrapper";

export default async function ConflictsPage() {
  const { activeTerm, conflicts, resolvedCount, schedulingExceptions } = await getConflictsPageData();

  return (
    <ConflictsPanelWrapper
      activeTerm={activeTerm}
      conflicts={conflicts}
      resolvedCount={resolvedCount}
      schedulingExceptions={schedulingExceptions}
    />
  );
}
