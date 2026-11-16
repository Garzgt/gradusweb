import { ArticleHero, Callout, Pager, Step, StepList, SubDivider } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SchedulingConflictsManualPage() {
  return (
    <>
      <ArticleHero
        kicker="9 — Scheduling"
        title="Conflicts"
        lede="Every unresolved conflict the generator or a manual edit introduced, plus a separate list of scheduling exceptions that need your sign-off."
      />

      <div className={styles.articleBody}>
        <h2>Resolving a conflict</h2>
        <p>
          Each conflict names its type (a teacher double-booked, a room double-booked, and so on), its severity,
          and which classes are involved. Fix the real problem first — usually by moving one of the classes in
          Manage — then come back here and mark it resolved, or resolve an entire severity group at once if you
          have cleared several of the same kind.
        </p>
        <Callout type="tip">
          Marking a conflict resolved does not change anything about the schedule itself — it only updates the
          conflict&apos;s own status. Always fix the actual double-booking in Manage first.
        </Callout>

        <SubDivider label="Scheduling exceptions" />
        <h2>Scheduling exceptions</h2>
        <p>
          Separate from ordinary conflicts, this list shows classes the generator could only place by relaxing
          one teacher&apos;s own opted-in rule — either their Early Start, Early End cutoff, or their Break
          Override. These are not double-bookings; they are last-resort placements the generator made because
          nothing else worked, and they need a human decision:
        </p>
        <StepList>
          <Step n={1}>
            <strong>Approve</strong> — signs off on the placement exactly as it already sits on the schedule.
            Nothing about the entry changes; this just records that you reviewed and accepted it.
          </Step>
          <Step n={2}>
            <strong>Reject</strong> — removes the placement entirely. The class goes back to unscheduled, the
            same as if the generator had never placed it, so you can place it by hand in Manage instead, or leave
            it unscheduled.
          </Step>
        </StepList>
        <Callout type="warning">
          A scheduling exception only exists because a teacher was specifically opted into Early Start, Early End
          or Break Override in their own Availability settings. If you did not expect to see any exceptions at
          all, check whether a teacher was opted into one of those by mistake.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/scheduling-conflicts" />
    </>
  );
}
