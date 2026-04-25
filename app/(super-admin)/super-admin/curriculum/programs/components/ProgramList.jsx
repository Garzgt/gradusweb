"use client";

import Image from "next/image";
import {
  PROGRAM_CATALOG,
  getDepartmentLogoSrc,
  getProgramCatalogEntry,
  sortProgramsByCatalog,
} from "../utils/programCatalog";
import styles from "../page.module.css";

export default function ProgramList({ initialPrograms, initialLoadError }) {
  const programs = sortProgramsByCatalog(initialPrograms ?? []);
  const programMap = new Map(programs.map((item) => [item.code, item]));

  const departmentCards = PROGRAM_CATALOG.map((catalogItem) => {
    const databaseRow = programMap.get(catalogItem.code);
    return {
      ...catalogItem,
      databaseRow,
      isSynced: Boolean(databaseRow),
    };
  });

  const syncedCount = departmentCards.filter((item) => item.isSynced).length;

  function formatTimestamp(value) {
    if (!value) return "Updated date unavailable";

    return new Date(value).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return (
    <>
      {initialLoadError && (
        <div className={`${styles.notice} ${styles.noticeError}`}>{initialLoadError}</div>
      )}

      <section className={styles.heroCard}>
        <div className={styles.heroLeft}>
          <span className={styles.heroLabel}>Curriculum Governance</span>
          <h1 className={styles.heroTitle}>Department Catalog</h1>
          <p className={styles.heroBody}>
            Department set is fixed. Logos and names are shown per department for
            curriculum reference.
          </p>
          <div className={styles.heroMeta}>
            <span className={styles.metaPill}>{departmentCards.length} fixed departments</span>
            <span className={styles.metaPill}>{syncedCount} synced with database</span>
          </div>
        </div>
      </section>

      <section className={styles.programGrid}>
        {departmentCards.map((department) => {
          const fallback = getProgramCatalogEntry(department.code);
          const displayName = department.databaseRow?.name ?? fallback.name;
          const updatedAt =
            department.databaseRow?.updated_at ?? department.databaseRow?.created_at;

          return (
            <article className={styles.programCard} key={department.code}>
              <div className={styles.cardMain}>
                <span className={styles.departmentLogoWrap}>
                  <Image
                    src={getDepartmentLogoSrc(department.code)}
                    alt={`${displayName} logo`}
                    width={96}
                    height={96}
                    className={styles.departmentLogo}
                  />
                </span>
                <div className={styles.cardInfo}>
                  <span className={styles.codePill}>{department.code}</span>
                  <h2 className={styles.programName}>{displayName}</h2>
                  <p className={styles.programDescription}>
                    {department.isSynced
                      ? "Registered in the curriculum database."
                      : "Not yet available in the database."}
                  </p>
                </div>
              </div>

              <div className={styles.cardFooter}>
                <span
                  className={`${styles.statusBadge} ${
                    department.isSynced ? styles.statusSynced : styles.statusPending
                  }`}
                >
                  <span className={styles.statusDot} />
                  {department.isSynced ? "Synced" : "Pending sync"}
                </span>
                <span className={styles.programUpdated}>
                  {department.isSynced
                    ? `Updated ${formatTimestamp(updatedAt)}`
                    : "No record found"}
                </span>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}

