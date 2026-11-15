import { getAuditLogs } from "./services/auditLogService";
import AuditLogList from "./components/AuditLogList";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { logs } = await getAuditLogs();

  return (
    <main className={styles.page}>
      <AuditLogList initialLogs={logs} />
    </main>
  );
}
