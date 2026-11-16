import { ArticleHero, Callout, Pager, Step, StepList, SubDivider } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SchedulingManageManualPage() {
  return (
    <>
      <ArticleHero
        kicker="8 — Scheduling"
        title="Manage"
        lede="The most detailed page in Gradus, because it is where you actually see and edit a generated schedule class by class, section by section."
      />

      <div className={styles.articleBody}>
        <h2>Opening a section&apos;s schedule</h2>
        <p>
          Pick a section from the top of the page to see its weekly grid — days across the top, time down the
          side, each placed class shown as a colored block spanning however long it runs.
        </p>

        <SubDivider label="Moving and placing classes" />
        <h2>Dragging a class to a new time</h2>
        <p>
          Drag any block to a different day or time slot. While dragging, every valid cell is color-coded live
          so you can see at a glance what will happen before you drop:
        </p>
        <ul>
          <li><strong>Green</strong> — fully available, no conflicts of any kind.</li>
          <li><strong>Teacher or section conflict</strong> — the slot is blocked because the teacher or the section already has a class at that time.</li>
          <li><strong>Room issue only</strong> — the teacher and section are free, but the current room is busy; Gradus will try to switch rooms automatically when you drop.</li>
          <li><strong>Teacher unavailable, room fine</strong> — outside that teacher&apos;s own configured availability window or during one of their breaks.</li>
        </ul>
        <p>
          Dropping onto anything other than green still works — Gradus will warn you and ask you to confirm the
          override — but green is always safe.
        </p>

        <h2>The unscheduled pool</h2>
        <p>
          Any subject with no class placed yet for this section shows up in the pool. Drag a pool item onto the
          grid the same way you would move an existing class, or claim a teacher for it first if it does not
          already have one — the pool lets you pick any active teacher for a pool item, not only teachers
          formally assigned to that subject, since this is meant for filling real gaps quickly.
        </p>
        <p>
          Pulling a placed class back off the grid (dragging it into the pool) unschedules it the same way —
          nothing is lost, it just moves back to needing a slot.
        </p>

        <SubDivider label="Teacher breaks" />
        <h2>Adding a break to a teacher&apos;s day</h2>
        <p>
          Open a teacher&apos;s own schedule view (the eye icon on any of their classes) to add or remove a break
          directly on their weekly grid, without leaving Manage:
        </p>
        <StepList>
          <Step n={1}>Double-click the cell where the break should start — it arms, shown shaded.</Step>
          <Step n={2}>Click the cell where the break should end. The break is created immediately.</Step>
          <Step n={3}>To cancel while armed instead of finishing it, press Escape.</Step>
          <Step n={4}>To delete an existing break, click the small trash icon on it.</Step>
        </StepList>
        <Callout type="tip">
          A reminder appears if you add a break that would land a split lecture-and-lab subject&apos;s two halves
          on the same day — that combination is never allowed for a split subject, so this is flagged before it
          becomes a confusing conflict later.
        </Callout>

        <SubDivider label="Display controls" />
        <h2>Show colors, Per Row / Per Subject, Day ends at, Grid view</h2>
        <p>
          A row of controls sits above the grid:
        </p>
        <ul>
          <li><strong>Show colors</strong> — toggle which conflict colors are visible on the resting (non-dragging) grid, or right-click a swatch to recolor it.</li>
          <li><strong>Per Row / Per Subject</strong> — Per Row shows each row&apos;s own exact real answer; Per Subject paints a whole block one color for its full duration, which can occasionally look different from what hovering over one exact row would tell you (a real drop always re-checks regardless of which display mode you are looking at).</li>
          <li><strong>Day ends at</strong> — extends how far down the grid renders, independent of the generator&apos;s own generation window. This is purely a display setting for Manage, reports, and exports.</li>
          <li><strong>Grid view</strong> — switches the row height between 30-minute and hourly display.</li>
        </ul>

        <SubDivider label="Bulk actions" />
        <h2>Unschedule All</h2>
        <p>
          Moves every eligible class in the currently open section back to the unscheduled pool in one action.
          A confirmation modal names exactly how many classes will move before anything actually happens.
        </p>

        <h2>Delete Schedules</h2>
        <p>
          A heavier, separate action from Unschedule All — it permanently deletes schedule entries (and any
          conflicts tied to them) rather than moving them to the pool. You can scope it to the whole term, one
          department, or a single section. Use this when you want to start over, not when you just want to
          rearrange.
        </p>
        <Callout type="danger">
          Delete Schedules cannot be undone. Unschedule All can — the subject just goes back to the pool and can
          be placed again. If you are not sure which one you want, you almost always want Unschedule All.
        </Callout>

        <h2>Manage&apos;s own day-end-time and grid-view settings</h2>
        <p>
          Unlike the Generation Settings on the Setup page, &quot;Day ends at&quot; and &quot;Grid view&quot; here
          only affect how Manage (and the related reports and exports) display the schedule — they never change
          what the automatic generator is allowed to do on its next run.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual/scheduling-manage" />
    </>
  );
}
