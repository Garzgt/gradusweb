import { ArticleHero, Callout, Pager, Step, StepList, SubDivider } from "../components/ManualBits";
import styles from "../page.module.css";

export default function TeachersManualPage() {
  return (
    <>
      <ArticleHero
        kicker="4 — Setup"
        title="Teachers"
        lede="Three pages: Teacher List (who they are), Availability (when they can teach), and Subject Assignments (what they teach). All three need real data before the generator can place a single class."
      />

      <div className={styles.articleBody}>
        <SubDivider label="Teacher List" />
        <h2>Teacher List</h2>
        <p>
          This is the teacher&apos;s HR-style record — name, employee number, employment type, and the caps that
          limit how much they can be scheduled: max teaching days per week and max load units. This record is
          separate from the teacher&apos;s login account (which lives under Account Management) — a teacher can
          exist here and be fully schedulable without ever having a login account at all.
        </p>
        <StepList>
          <Step n={1}>Go to <strong>Teachers &gt; Teacher List</strong> and click <strong>Add Teacher</strong>.</Step>
          <Step n={2}>
            Fill in their name, employment type (full-time or part-time), and their teaching caps. Full-time and
            part-time teachers default to different weekly hour limits.
          </Step>
          <Step n={3}>Save. The teacher now exists but has no availability or assignments yet — both come next.</Step>
        </StepList>

        <SubDivider label="Availability" />
        <h2>Availability</h2>
        <p>
          For every day of the week a teacher can teach, set their start and end time. The generator will never
          place a class for that teacher outside this window, or on a day they have no window set at all, unless
          you turn on the &quot;Teachers Follow Generation Window&quot; setting in Scheduling &gt; Setup (covered
          later) — and even then, breaks are always respected regardless.
        </p>
        <StepList>
          <Step n={1}>Pick a teacher and a day, and set their available start and end time for that day.</Step>
          <Step n={2}>
            To add a break inside that window (lunch, a standing commitment), double-click the starting cell on
            the day&apos;s row to arm it, then click the cell where the break should end.
          </Step>
          <Step n={3}>Repeat for every day they teach. A day with no window set means they are not available that day at all.</Step>
        </StepList>
        <Callout type="tip">
          Two per-teacher opt-in settings live here too: <strong>Early Start, Early End</strong> (lets the
          generator treat a teacher who starts at the earliest possible time as also needing to finish by a
          shared cutoff time that same day) and <strong>Break Override</strong> (lets the generator cross this
          teacher&apos;s break only as an absolute last resort, flagged for you to approve or reject afterward in
          Scheduling &gt; Conflicts). Neither one changes anything unless you opt a teacher into it here.
        </Callout>

        <SubDivider label="Subject Assignments" />
        <h2>Subject Assignments</h2>
        <p>
          This is what actually makes a teacher eligible to be scheduled for a subject — the generator will not
          assign a teacher to a subject they have no assignment row for, for the active term.
        </p>
        <StepList>
          <Step n={1}>Go to <strong>Teachers &gt; Subject Assignments</strong>, pick a teacher, and assign one or more subjects to them for the active term.</Step>
          <Step n={2}>
            Optionally set a max number of sections for that specific subject (if they should not teach more than
            2 sections of it, for example), or a preferred room — the generator tries the preferred room first
            before falling back to any other available one.
          </Step>
          <Step n={3}>
            Repeat for every subject they teach this term. The same page also shows their current teaching load
            against their caps, so you can see if you are approaching a limit as you assign.
          </Step>
        </StepList>
        <Callout type="tip">
          Non-subject workload — committee work, research load, guidance counseling — can be added here too as
          an &quot;other task&quot; with its own weekly hours. It counts toward the teacher&apos;s overall Teaching
          Hours per Week cap even though it has no subject, section, or room of its own.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/teachers" />
    </>
  );
}
