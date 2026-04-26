import { getPublishPageData } from "./services/publishService";
import PublishPanelWrapper from "./components/PublishPanelWrapper";

export default async function PublishPage() {
  const { activeTerm, stats } = await getPublishPageData();
  const alreadyPublished = activeTerm?.is_locked ?? false;

  return (
    <PublishPanelWrapper
      activeTerm={activeTerm}
      stats={stats}
      alreadyPublished={alreadyPublished}
    />
  );
}
