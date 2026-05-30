import { getSystemStats } from "./services/systemSettingsService";
import { getSession } from "../../../../lib/auth/sessionGuard";
import SystemSettingsClient from "./components/SystemSettingsClient";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  let stats = {
    teacherCount: 0, programCount: 0, versionCount: 0, subjectCount: 0,
    activeTerm: null, conflictCount: 0, sectionCount: 0, assignmentCount: 0,
  };

  let user = null;

  try {
    const [fetchedStats, session] = await Promise.all([
      getSystemStats(),
      getSession(),
    ]);
    stats = fetchedStats;
    user  = session?.user ?? null;
  } catch (err) {
    console.error("[system-settings/page]", err);
  }

  return (
    <main className={styles.page}>
      <SystemSettingsClient stats={stats} user={user} />
    </main>
  );
}
