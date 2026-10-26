import { getPublishPageData } from "./services/publishService";
import PublishPanelWrapper from "./components/PublishPanelWrapper";

export default async function PublishPage() {
  const { activeTerm, stats, alreadyPublished, isStale } = await getPublishPageData();

  return (
    <PublishPanelWrapper
      activeTerm={activeTerm}
      stats={stats}
      alreadyPublished={alreadyPublished}
      isStale={isStale}
    />
  );
}
