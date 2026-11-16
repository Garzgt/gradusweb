import { ArticleHero, Callout, Pager, Step, StepList } from "../components/ManualBits";
import styles from "../page.module.css";

export default function AcademicTermsManualPage() {
  return (
    <>
      <ArticleHero
        kicker="1 — Setup"
        title="Academic Terms"
        lede="Every piece of data in Gradus — sections, assignments, schedules — belongs to a specific term. This is always the first page you touch, for every new school year or semester."
      />

      <div className={styles.articleBody}>
        <h2>What a term is</h2>
        <p>
          A term is one school year and semester combination, like &quot;2026-2027, 1st Semester.&quot; Gradus
          also supports Summer terms as a separate flag on top of 1st Semester, rather than a &quot;3rd
          semester&quot; — this matters because Summer sections work a little differently later on (see the
          Sections and Scheduling pages), but as far as Academic Terms is concerned, creating one is the same
          either way.
        </p>

        <h2>Creating a term</h2>
        <StepList>
          <Step n={1}>Go to <strong>Academic Terms</strong> in the sidebar.</Step>
          <Step n={2}>Click <strong>Create Term</strong>.</Step>
          <Step n={3}>Pick the school year and semester. Check the Summer box only if this is a Summer term.</Step>
          <Step n={4}>Save. The new term appears in the list, but it is not active yet.</Step>
        </StepList>

        <h2>Activating a term</h2>
        <p>
          Only one term can be active at a time. Activating a term automatically deactivates whichever term was
          active before it — you never have two active terms at once, and you never have to manually turn the old
          one off first.
        </p>
        <Callout type="tip">
          The active term is what every other page in Gradus means when it says &quot;this term.&quot; Sections,
          Teacher Availability, Subject Assignments, and the whole Scheduling flow all read and write against
          whichever term is currently active. If you cannot find data you expect to see, check which term is
          active first.
        </Callout>

        <h2>Locking a term</h2>
        <p>
          Locking is a separate control from publishing a schedule (that happens later, in Scheduling &gt;
          Publish). Locking a term closes grade entry for teachers — it is a grading-facing control, not a
          scheduling one. A term can be published without being locked, and locked without being published;
          the two do not depend on each other.
        </p>

        <h2>Carrying over data from a previous term</h2>
        <p>
          Setting up Teacher Availability and Subject Assignments from nothing every single term would be a lot
          of repeated work. The <strong>carry over data</strong> button on a term lets you copy that data forward
          from an earlier term into a new one:
        </p>
        <StepList>
          <Step n={1}>Create and save the new term first, if you have not already.</Step>
          <Step n={2}>Open the carry-over tool and pick the source term (the one you are copying from) and the target term (the new one).</Step>
          <Step n={3}>
            Choose what to copy: teacher availability, subject assignments, or both. You do not have to carry
            over everything at once.
          </Step>
          <Step n={4}>
            Run it. Gradus only copies rows that do not already exist in the target term, so running it more than
            once is safe — it will not create duplicates.
          </Step>
        </StepList>
        <Callout type="tip">
          Carrying over is additive, not a full copy-paste replacement. If a teacher&apos;s availability changed
          for the new term, carry over everyone else first, then manually adjust just that one teacher in Teacher
          Availability — you do not need to undo the whole carry-over to fix one person.
        </Callout>

        <h2>Deleting a term</h2>
        <p>
          Deleting a term removes everything tied to it — sections, schedule entries, grades, the works — which
          is why it asks for your password before it lets you confirm. Only delete a term if you created it by
          mistake or are cleaning up old test data; there is no undo.
        </p>
        <Callout type="danger">
          Deleting a term is permanent and cascades to every table that depends on it. If you are not certain,
          do not delete — ask a more experienced admin first.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/academic-terms" />
    </>
  );
}
