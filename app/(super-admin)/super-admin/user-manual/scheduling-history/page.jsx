import { ArticleHero, Callout, Pager } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SchedulingHistoryManualPage() {
  return (
    <>
      <ArticleHero
        kicker="11 — Scheduling"
        title="Generation History"
        lede="Every generation run for the active term, and the two controls for undoing a publish or clearing old runs."
      />

      <div className={styles.articleBody}>
        <h2>Reading the history list</h2>
        <p>
          Every run shows its status, when it started and finished, and its own copy of the summary report — how
          many classes were placed, how many were unscheduled, and the strategy the generator used. This is the
          first place to check if you want to know &quot;what happened the last time someone generated this
          term,&quot; including runs from before you were the one working on it.
        </p>

        <h2>Unpublishing</h2>
        <p>
          If a term was published and you need to pull it back — students should not see it yet after all, for
          example — Unpublish reverts the schedule back to draft. It is the direct undo for Publish, and it is
          independent of locking, the same way publishing itself is.
        </p>

        <h2>Clearing generation logs</h2>
        <p>
          Removes old generation run history for the term. This only deletes the log records themselves; it has
          no effect on the actual schedule entries currently in place.
        </p>
        <Callout type="warning">
          Clearing logs is permanent for that history. It does not undo or change the current schedule, but once
          cleared, you lose the ability to look back at what an older run actually did.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/scheduling-history" />
    </>
  );
}
