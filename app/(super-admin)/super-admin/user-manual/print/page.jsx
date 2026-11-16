"use client";

import { useEffect } from "react";
import GettingStartedManualPage from "../page";
import FullWalkthroughManualPage from "../full-walkthrough/page";
import AcademicTermsManualPage from "../academic-terms/page";
import CurriculumManualPage from "../curriculum/page";
import SectionsManualPage from "../sections/page";
import TeachersManualPage from "../teachers/page";
import RoomsVenuesManualPage from "../rooms-venues/page";
import SchedulingSetupManualPage from "../scheduling-setup/page";
import SchedulingGenerateManualPage from "../scheduling-generate/page";
import SchedulingManageManualPage from "../scheduling-manage/page";
import SchedulingConflictsManualPage from "../scheduling-conflicts/page";
import SchedulingPublishManualPage from "../scheduling-publish/page";
import SchedulingHistoryManualPage from "../scheduling-history/page";
import ReportsExportsManualPage from "../reports-exports/page";
import styles from "../page.module.css";

// Every manual section stacked in TOC order, one real page-break between
// each (see .printSection + .printSection in page.module.css). Each
// component already renders its own ArticleHero/articleBody/Pager — the
// Pager is hidden unconditionally inside .printAll, since Previous/Next
// between sections of the same combined document isn't meaningful once
// they're all already stacked together.
const SECTIONS = [
  GettingStartedManualPage,
  FullWalkthroughManualPage,
  AcademicTermsManualPage,
  CurriculumManualPage,
  SectionsManualPage,
  TeachersManualPage,
  RoomsVenuesManualPage,
  SchedulingSetupManualPage,
  SchedulingGenerateManualPage,
  SchedulingManageManualPage,
  SchedulingConflictsManualPage,
  SchedulingPublishManualPage,
  SchedulingHistoryManualPage,
  ReportsExportsManualPage,
];

export default function UserManualPrintPage() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 150);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={styles.printAll}>
      <div className={styles.printToolbar}>
        <p className={styles.printToolbarText}>
          Every manual section, combined into one A4 document. Use your browser&apos;s print dialog and choose
          &quot;Save as PDF&quot; as the destination.
        </p>
        <button type="button" className={styles.printBtn} onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>

      <div className={styles.printCover}>
        <p className={styles.printCoverKicker}>Gradus</p>
        <h1 className={styles.printCoverTitle}>Super Admin User Manual</h1>
        <p className={styles.printCoverSub}>
          Academic Terms, Curriculum, Sections, Teachers, Rooms and Venues, Scheduling, and Reports and Exports —
          the complete admin workflow, start to finish.
        </p>
      </div>

      {SECTIONS.map((SectionComponent, i) => (
        <section className={styles.printSection} key={i}>
          <SectionComponent />
        </section>
      ))}
    </div>
  );
}
