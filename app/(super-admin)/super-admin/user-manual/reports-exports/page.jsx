import { ArticleHero, Callout, Pager, Step, StepList, SubDivider } from "../components/ManualBits";
import styles from "../page.module.css";

export default function ReportsExportsManualPage() {
  return (
    <>
      <ArticleHero
        kicker="12 — Reports and Exports"
        title="Reports and Exports"
        lede="Four pages under one sidebar group: three read-only on-screen schedule reports, plus Print and Export, where you actually produce a file to hand out."
      />

      <div className={styles.articleBody}>
        <SubDivider label="Schedule Reports" />
        <h2>Schedule Reports (Section / Teacher / Venue)</h2>
        <p>
          These three pages are for looking something up quickly, on screen, without producing a file. Each one
          shows the same underlying schedule, just organized around a different starting point:
        </p>
        <ul>
          <li>
            <strong>Schedule Reports (Section)</strong> — pick a section and see its full weekly timetable, plus
            a quick stat row: how many classes are scheduled, how many conflicts it has, and its total weekly
            hours.
          </li>
          <li>
            <strong>Schedule Reports (Teacher)</strong> — the same idea from a teacher&apos;s point of view: pick
            a teacher and see everything they are scheduled to teach that week, across every section.
          </li>
          <li>
            <strong>Schedule Reports (Venue)</strong> — pick a room or venue and see how it is used across the
            week, useful for spotting a room that is sitting empty or one that is overbooked.
          </li>
        </ul>
        <Callout type="tip">
          These three pages are read-only. If something looks wrong on one of them, the fix happens in
          <strong> Scheduling &gt; Manage</strong>, not here — this is a view, not an editor.
        </Callout>

        <SubDivider label="Print and Export" />
        <h2>Print and Export</h2>
        <p>
          This is where a report becomes an actual file you can hand out: an Excel spreadsheet, or a printable
          PDF that opens in a new tab ready to print. It has the same three categories as the reports above —
          Section, Teacher, and Room &amp; Venue — each as its own card.
        </p>
        <StepList>
          <Step n={1}>Go to <strong>Reports and Exports &gt; Print and Export</strong>.</Step>
          <Step n={2}>
            On the card for what you are exporting, click <strong>Select sections&hellip;</strong> (or teachers,
            or rooms) and pick one, several, or an entire department at once from the picker.
          </Step>
          <Step n={3}>
            Click <strong>Excel</strong> to download a spreadsheet, or <strong>PDF Preview</strong> to open a
            ready-to-print view in a new tab instead. You can do both from the same selection without picking
            again.
          </Step>
        </StepList>

        <h2>Signatories</h2>
        <p>
          Every export shows signature lines at the bottom — registrar, dean, and so on. These are configured
          once, in one place, and then reused automatically by every export after that.
        </p>
        <StepList>
          <Step n={1}>
            At the top of the Print and Export page, click <strong>Manage</strong> on the Signatories banner.
          </Step>
          <Step n={2}>Add the name and title for each person who should sign a printed schedule.</Step>
          <Step n={3}>
            Save and close. Every export you produce from now on — Excel or PDF, for any section, teacher, or
            venue — shows these names at the bottom automatically.
          </Step>
        </StepList>
        <Callout type="tip">
          If no signatories are configured yet, exports still work — they just show blank signature lines
          instead. There is no requirement to set this up before exporting.
        </Callout>

        <Callout type="warning">
          An export is a snapshot taken at the moment you generate it. If you move a class in Manage, resolve a
          conflict, or republish afterward, the file you already downloaded does not update itself — export again
          to hand out a current copy.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/reports-exports" />
    </>
  );
}
