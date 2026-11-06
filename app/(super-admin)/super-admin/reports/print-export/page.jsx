import { getActiveTerm, getPrograms, getSectionsForPicker, getTeachersForPicker, getVenuesForPicker } from "../../../../../lib/reports/scheduleData";
import { getSignatories } from "../../../../../lib/reports/signatoriesService";
import ExportOptions from "./components/ExportOptions";
import styles from "./page.module.css";

export default async function PrintExportPage() {
  const activeTerm = await getActiveTerm();
  const [programs, sections, teachers, venues, signatories] = await Promise.all([
    getPrograms(),
    getSectionsForPicker(activeTerm?.id ?? null),
    getTeachersForPicker(),
    getVenuesForPicker(),
    // Tolerates the report_signatories table not existing yet mid-rollout —
    // the rest of the page still works, the Signatories section just shows empty.
    getSignatories().catch((err) => { console.error("getSignatories failed:", err.message); return []; }),
  ]);

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <p className={styles.pageEyebrow}>Reports &amp; Exports</p>
          <h1 className={styles.pageTitle}>Print and Export</h1>
          <p className={styles.pageSubtitle}>
            Export class schedules to Excel or open a printable PDF preview
          </p>
          {activeTerm ? (
            <div className={styles.metaRow}>
              <span className={styles.metaPill}>{activeTerm.school_year}</span>
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                {activeTerm.is_summer ? "Summer Term" : `${activeTerm.semester === 1 ? "1st" : "2nd"} Semester`} — Active
              </span>
            </div>
          ) : (
            <div className={styles.metaRow}>
              <span className={`${styles.metaPill} ${styles.metaPillWarn}`}>No active term</span>
            </div>
          )}
        </div>
      </div>

      {!activeTerm && (
        <div className={styles.noTermBanner}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          No active academic term found. Set an active term to enable exports.
        </div>
      )}

      <ExportOptions activeTerm={activeTerm} programs={programs} sections={sections} teachers={teachers} venues={venues} signatories={signatories} />
    </div>
  );
}
