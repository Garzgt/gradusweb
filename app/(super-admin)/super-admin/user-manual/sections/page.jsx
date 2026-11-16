import { ArticleHero, Callout, Pager, Step, StepList } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SectionsManualPage() {
  return (
    <>
      <ArticleHero
        kicker="3 — Setup"
        title="Sections"
        lede="A section is one real class group — BSIT 2-A, BSHM 1-B — scoped to a term. This is what the generator actually fills a schedule for."
      />

      <div className={styles.articleBody}>
        <h2>Creating a section</h2>
        <StepList>
          <Step n={1}>Go to <strong>Sections</strong> and click <strong>Add Section</strong>.</Step>
          <Step n={2}>
            Give it a section code (like &quot;2-A&quot;), pick the department, curriculum version, year level,
            and semester.
          </Step>
          <Step n={3}>Save. The section now exists for the active term, with no subjects scheduled yet — that happens in Scheduling.</Step>
        </StepList>

        <Callout type="tip">
          Duplicating an existing section (rather than creating one from scratch) copies its blocked days setup
          with it, which is a real time-saver if you are creating several sections of the same year level back to
          back.
        </Callout>

        <h2>Weekly Class Days and Block Class Days</h2>
        <p>
          These two settings work together, and understanding how is one of the more important things in this
          whole manual, because getting them wrong is a common cause of subjects going unscheduled for reasons
          that are not obvious from the Sections page alone.
        </p>
        <ul>
          <li>
            <strong>Weekly Class Days</strong> is a target set per department and year level (BSIT Year 2, for
            example) — &quot;sections at this level should use 5 days a week.&quot; It is configured on the
            Scheduling &gt; Setup page, not here.
          </li>
          <li>
            <strong>Block Class Days</strong> is set per individual section — &quot;this specific section cannot
            have class on Saturday,&quot; for example, because of a shared facility or a known conflict.
          </li>
        </ul>
        <p>
          Blocking too many days can make a section&apos;s own Weekly Class Days target mathematically
          impossible — if a BSIT Year 2 section is supposed to use 5 days a week but you block 2 of the 6
          available days, that only leaves 4, and the target can never be hit. Gradus checks this and refuses to
          save a block-days change that would make the target unreachable, rather than letting you save it and
          finding out later as an unexplained unscheduled subject.
        </p>
        <Callout type="warning">
          Because the two settings depend on each other, they are edited together in one place — open the Weekly
          Class Days cell for a department and year level on the Scheduling &gt; Setup page, and every section at
          that level is listed right there with its own block-days editor, side by side with the target they all
          share.
        </Callout>

        <h2>Summer sections work a little differently</h2>
        <p>
          A Summer section does not pull its subjects from the curriculum automatically the way a regular
          semester section does. Instead, you manually assign which subjects (and which teacher for each) that
          specific Summer section offers, through the section&apos;s own roster editor. This is intentional — Summer
          is normally used for backlog or retake subjects, which vary section by section, not by the regular
          curriculum map.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual/sections" />
    </>
  );
}
