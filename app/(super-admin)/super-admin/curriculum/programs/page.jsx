import ProgramList from "./components/ProgramList";
import styles from "./page.module.css";
import { getPrograms } from "./services/programService";

export default async function Page() {
  let programs = [];
  let initialLoadError = "";

  try {
    programs = await getPrograms();
  } catch (error) {
    console.error("[programs/page]", error);
    initialLoadError =
      "Unable to load programs right now. You can refresh and try again.";
  }

  return (
    <div className={styles.page}>
      <ProgramList initialPrograms={programs} initialLoadError={initialLoadError} />
    </div>
  );
}
