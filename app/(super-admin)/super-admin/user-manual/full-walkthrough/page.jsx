import { ArticleHero, Callout, Pager, Step, StepList, SubDivider } from "../components/ManualBits";
import styles from "../page.module.css";

export default function FullWalkthroughManualPage() {
  return (
    <>
      <ArticleHero
        kicker="Full Walkthrough"
        title="Start to finish: Academic Terms to Export"
        lede="One continuous path through every page you need, in the exact order you need them, from creating the term to handing out the finished schedule. Each deep-dive page in the sidebar explains one stop on this path in more detail."
      />

      <div className={styles.articleBody}>
        <p>
          This page is the whole workflow end to end, condensed into one numbered sequence. Follow it top to
          bottom the first time you set up a term. If a step needs more depth than fits here, it links back to
          its own full page in the sidebar.
        </p>

        <SubDivider label="Stage 1 — Foundation" />
        <h2>1. Create and activate the term</h2>
        <StepList>
          <Step n={1}>
            Go to <strong>Academic Terms</strong> and create the term you are scheduling (school year, semester,
            and the Summer checkbox if it applies).
          </Step>
          <Step n={2}>
            Activate it. Every page from here on reads and writes against whichever term is active, so this has
            to happen before anything else.
          </Step>
          <Step n={3}>
            If you already ran a previous term in Gradus, use <strong>carry over data</strong> on the new term to
            copy teacher availability and subject assignments forward instead of rebuilding them from scratch.
          </Step>
        </StepList>

        <h2>2. Build the curriculum</h2>
        <StepList>
          <Step n={1}>
            Under <strong>Curriculum &gt; Departments</strong>, make sure the department (program) you are
            scheduling for already exists.
          </Step>
          <Step n={2}>
            Under <strong>Curriculum &gt; Curriculum Versions</strong>, confirm the department has an active
            curriculum version. Create one if it does not.
          </Step>
          <Step n={3}>
            Under <strong>Curriculum &gt; Subjects</strong>, make sure every subject for that version exists, with
            its correct units, year level, semester, subject type, and delivery pattern set. The delivery pattern
            is what the generator uses to decide how a subject gets placed, so this is worth getting right now
            rather than fixing after a generation run.
          </Step>
        </StepList>
        <Callout type="tip">
          If your curriculum already exists as a PDF table, the Subjects page can import it directly instead of
          typing every subject in by hand.
        </Callout>

        <h2>3. Create the sections</h2>
        <StepList>
          <Step n={1}>
            Go to <strong>Sections</strong> and create one section for every class group this term — BSIT 2-A,
            BSHM 1-B, and so on.
          </Step>
          <Step n={2}>
            If a section has a day it genuinely cannot hold class (a shared facility conflict, for example), set
            that section&apos;s Block Class Days now. Leave it alone otherwise — it can always be adjusted later
            from Scheduling &gt; Setup.
          </Step>
        </StepList>

        <SubDivider label="Stage 2 — People and places" />
        <h2>4. Add teachers and set their availability</h2>
        <StepList>
          <Step n={1}>
            Under <strong>Teachers &gt; Teacher List</strong>, add every teacher who will be scheduled this term,
            with their employment type and teaching caps.
          </Step>
          <Step n={2}>
            Under <strong>Teachers &gt; Availability</strong>, set each teacher&apos;s start and end time for
            every day they can teach, plus any breaks inside that window. A day left blank means they are not
            available that day at all.
          </Step>
        </StepList>

        <h2>5. Assign subjects to teachers</h2>
        <StepList>
          <Step n={1}>
            Under <strong>Teachers &gt; Subject Assignments</strong>, assign each teacher to the subjects they
            teach this term. The generator will not place a class for a teacher who has no assignment row for
            that subject.
          </Step>
          <Step n={2}>
            Optionally set a per-subject section cap or a preferred room while you are here — the generator
            tries a preferred room first, before any other available one.
          </Step>
        </StepList>
        <Callout type="warning">
          A subject with only one qualified teacher is the single most common reason a class ends up genuinely
          unscheduled later. If you have the staffing for it, assigning a second teacher to a subject&apos;s
          busiest sections now saves time chasing it down after a generation run.
        </Callout>

        <h2>6. Set up rooms and venues</h2>
        <StepList>
          <Step n={1}>
            Go to <strong>Rooms and Venues</strong> and make sure every room and venue you actually have exists,
            with the correct type (lecture room, lab, open area, off-campus for OJT).
          </Step>
          <Step n={2}>
            If a room should only be used by one department, such as a dedicated kitchen, set its Allowed
            Programs. Leave it empty for any room that is open to everyone — that is the normal case.
          </Step>
        </StepList>

        <SubDivider label="Stage 3 — Generating the schedule" />
        <h2>7. Configure Scheduling Setup</h2>
        <StepList>
          <Step n={1}>
            Go to <strong>Scheduling &gt; Setup</strong> and check the readiness checklist at the top. Anything at
            zero points back to a stage above that still needs attention.
          </Step>
          <Step n={2}>
            Review Weekly Class Days for every department and year level you are scheduling, and confirm it is
            achievable against each section&apos;s Block Class Days.
          </Step>
          <Step n={3}>
            Set the Generation Settings for this run: the generation window, Early In/Early Out cutoff, Teachers
            Follow Generation Start &amp; End Time, Lecture Subjects Stay Single Day, and Hourly Start Times Only.
            All five are optional and off (or wide open) by default — only turn one on if you specifically need
            its behavior.
          </Step>
        </StepList>

        <h2>8. Generate</h2>
        <StepList>
          <Step n={1}>Go to <strong>Scheduling &gt; Generate</strong> and click <strong>Generate</strong>.</Step>
          <Step n={2}>
            Read the report once it finishes. It tells you how many classes were placed, how many are
            unscheduled, and why, if anything is.
          </Step>
        </StepList>
        <Callout type="warning">
          Generating replaces the term&apos;s entire schedule. Publish a version first if you want to keep it
          before generating again.
        </Callout>

        <SubDivider label="Stage 4 — Review and finalize" />
        <h2>9. Review and adjust in Manage</h2>
        <StepList>
          <Step n={1}>
            Go to <strong>Scheduling &gt; Manage</strong> and open each section&apos;s grid to look over what the
            generator placed.
          </Step>
          <Step n={2}>
            Drag any class to a better slot if needed — the grid color-codes every cell live while you drag, so
            you can see what will happen before you drop.
          </Step>
          <Step n={3}>
            If anything is still in the unscheduled pool, drag it onto an open slot by hand, or go back to Setup
            and Generate once the underlying gap (a missing teacher, a tight day cap) is fixed.
          </Step>
        </StepList>

        <h2>10. Resolve conflicts</h2>
        <StepList>
          <Step n={1}>
            Go to <strong>Scheduling &gt; Conflicts</strong> and fix any double-booking it lists, usually by
            moving one of the classes in Manage.
          </Step>
          <Step n={2}>
            Approve or reject any scheduling exceptions listed there too — these are last-resort placements that
            used a teacher&apos;s own Early Start/End or Break Override opt-in, and they need a decision from you
            before this stage is really done.
          </Step>
        </StepList>

        <h2>11. Publish</h2>
        <StepList>
          <Step n={1}>Go to <strong>Scheduling &gt; Publish</strong> and review the readiness summary one last time.</Step>
          <Step n={2}>
            Click <strong>Publish</strong>. Students can now see their classes for this term.
          </Step>
          <Step n={3}>
            If you edit the schedule again after this, come back and click <strong>Republish</strong> — Gradus
            detects the drift and offers it automatically, and it notifies students that the schedule changed
            rather than that it is newly available.
          </Step>
        </StepList>

        <SubDivider label="Stage 5 — Export" />
        <h2>12. Hand out the schedule</h2>
        <p>
          Publishing makes the schedule visible inside Gradus. Exporting is the separate step for getting it into
          a document you can print, email, or post on a bulletin board. This lives under its own
          <strong> Reports and Exports</strong> section in the sidebar, which has two different kinds of pages:
        </p>
        <ul>
          <li>
            <strong>Schedule Reports (Section / Teacher / Venue)</strong> — three read-only, on-screen schedule
            grids for quickly looking something up (what does this teacher&apos;s week look like, what is this
            room booked for) without producing a file.
          </li>
          <li>
            <strong>Print and Export</strong> — where you actually generate a file: an Excel download, or a
            printable PDF preview that opens in a new tab ready to print.
          </li>
        </ul>
        <StepList>
          <Step n={1}>
            Go to <strong>Reports and Exports &gt; Print and Export</strong>.
          </Step>
          <Step n={2}>
            Pick what you are exporting a schedule for — one or more sections, teachers, or venues, or a whole
            department at once — using the picker for that category.
          </Step>
          <Step n={3}>
            Choose <strong>Download</strong> for an Excel file, or <strong>Print preview</strong> to open a
            ready-to-print PDF view in a new tab instead.
          </Step>
        </StepList>
        <Callout type="tip">
          Every export shows signature lines at the bottom (for the registrar, dean, and so on). Set those names
          up once from the <strong>Manage</strong> button on the Signatories banner at the top of the Print and
          Export page, and every export afterward uses them automatically — you do not have to re-enter them per
          export.
        </Callout>
        <Callout type="warning">
          An export is a snapshot of the schedule at the moment you generate it. If you move a class in Manage or
          republish afterward, re-export to hand out an up-to-date copy — an old export does not update itself.
        </Callout>

        <h2>You are done</h2>
        <p>
          That is the complete workflow, start to finish. Most of it is one-time setup per term — once a term is
          running, the day-to-day work is mostly in Manage, Conflicts, and Print and Export, with Academic Terms&apos;
          carry-over feature doing most of the heavy lifting the next time a new term starts.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual/full-walkthrough" />
    </>
  );
}
