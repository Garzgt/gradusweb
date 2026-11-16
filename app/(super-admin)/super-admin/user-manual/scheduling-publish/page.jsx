import { ArticleHero, Callout, Pager, Step, StepList } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SchedulingPublishManualPage() {
  return (
    <>
      <ArticleHero
        kicker="10 — Scheduling"
        title="Publish"
        lede="Makes the schedule visible to students. Publishing does not lock the term — those are two separate, independent controls."
      />

      <div className={styles.articleBody}>
        <h2>Before you publish</h2>
        <p>
          The Publish page shows a quick readiness summary: how many classes, sections, and teachers are
          covered, and how many unresolved conflicts still exist. Severe (hard) conflicts are worth clearing
          before publishing — students will see the schedule exactly as it stands the moment you publish it.
        </p>

        <h2>Publishing</h2>
        <StepList>
          <Step n={1}>Review the readiness summary.</Step>
          <Step n={2}>Click <strong>Publish</strong>.</Step>
          <Step n={3}>Students can now see their classes for this term.</Step>
        </StepList>

        <h2>Republishing</h2>
        <p>
          If you edit the schedule after already publishing once (moving a class in Manage, or generating again),
          the Publish page detects that the live schedule has drifted from what was last published and offers
          <strong> Republish</strong> instead of a dead-end &quot;already published&quot; message. Republishing
          sends students a different notification than the first publish does — &quot;the schedule changed,
          please check your advising plan again&quot; — rather than the original &quot;your schedule is now
          available&quot; message.
        </p>
        <Callout type="tip">
          Publishing and locking a term are unrelated. Locking (on the Academic Terms page) closes grade entry
          for teachers — it has nothing to do with whether students can see their schedule. A term can be
          published without being locked, and locked without ever being published.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/scheduling-publish" />
    </>
  );
}
