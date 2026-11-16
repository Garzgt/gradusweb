import { ArticleHero, Callout, Pager, Step, StepList } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SchedulingGenerateManualPage() {
  return (
    <>
      <ArticleHero
        kicker="7 — Scheduling"
        title="Generate"
        lede="Where you actually run the automatic generator, once everything in Setup is ready."
      />

      <div className={styles.articleBody}>
        <h2>Running a generation</h2>
        <StepList>
          <Step n={1}>Go to <strong>Scheduling &gt; Generate</strong>.</Step>
          <Step n={2}>Optionally add a note describing why you are generating (useful later when looking back through Generation History).</Step>
          <Step n={3}>Click <strong>Generate</strong>. A progress indicator appears — a normal run finishes in well under a minute, even for a full term.</Step>
        </StepList>

        <Callout type="warning">
          Generating is a full regeneration — it replaces the term&apos;s entire existing schedule rather than
          adding to it. Any manual edits you made in Manage before generating again will be gone unless you have
          already published that version. If you want to keep a manually-adjusted schedule, publish it first.
        </Callout>

        <h2>Reading the report</h2>
        <p>
          When a run finishes, it shows how many classes were placed, how many are still unscheduled, and how
          many conflicts exist. If anything is unscheduled, the report explains why — which subject, which
          section, and the most likely reason (no qualified teacher had an open slot, every matching room was
          full, and so on) — rather than just leaving you to guess.
        </p>
        <Callout type="tip">
          A section&apos;s preferred room satisfaction is also shown, when any preferred rooms are configured —
          how many of them were actually honored, and for any that were not, which class is holding that room
          instead.
        </Callout>

        <h2>Cancelling a run</h2>
        <p>
          A run in progress can be cancelled from this same page. Cancelling stops the generator from making any
          further changes and leaves whatever was already placed up to that point — it does not roll back to the
          schedule that existed before you clicked Generate.
        </p>

        <h2>If something is unscheduled</h2>
        <p>
          A genuinely unscheduled subject after a full generation run is almost always a real capacity problem —
          not enough teacher time, room time, or weekly days to fit everything in — rather than a bug. The most
          common real fixes are: raise a Weekly Class Days cap for that department and year level (Setup), add a
          second qualified teacher for a subject that currently has only one, or loosen a section&apos;s blocked
          days if one is set. Before changing any of those, check Scheduling &gt; Conflicts — it often explains
          exactly which specific wall the generator hit.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual/scheduling-generate" />
    </>
  );
}
