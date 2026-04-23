import VersionList from "./components/VersionList";
import styles from "./page.module.css";
import { getCurriculumVersionsPageData } from "./services/versionService";

export default async function Page() {
  let initialData = {
    versions: [],
    programs: [],
    terms: [],
  };

  let initialLoadError = "";

  try {
    initialData = await getCurriculumVersionsPageData();
  } catch (error) {
    console.error("[versions/page]", error);
    initialLoadError =
      "Unable to load curriculum versions right now. You can refresh and try again.";
  }

  return (
    <div className={styles.page}>
      <VersionList
        initialVersions={initialData.versions}
        programs={initialData.programs}
        terms={initialData.terms}
        initialLoadError={initialLoadError}
      />
    </div>
  );
}
