import { ArticleHero, Callout, Pager } from "../components/ManualBits";
import styles from "../page.module.css";

export default function SchedulingSetupManualPage() {
  return (
    <>
      <ArticleHero
        kicker="6 — Scheduling"
        title="Setup"
        lede="A readiness checklist plus the Generation Settings panel, where you configure the rules the automatic generator follows before you ever click Generate."
      />

      <div className={styles.articleBody}>
        <h2>The readiness checklist</h2>
        <p>
          At the top of the Setup page is a running tally of how much real data exists for the active term —
          sections, curriculum versions, teachers, assignments, availability, venues, subjects. If any of these
          are at zero, that is a direct signal something earlier in this manual still needs attention before
          generating will produce a useful result.
        </p>

        <h2>Weekly Class Days</h2>
        <p>
          A grid of every department and year level, each cell showing how many days a week sections at that
          level should use. Clicking a cell opens a combined editor: the target itself, alongside every section
          at that level with its own Block Class Days setting, so you can see and adjust both halves of this
          relationship (see the Sections page of this manual) in one place.
        </p>

        <h2>Generation Settings</h2>
        <p>
          Every control below only affects what the <strong>automatic generator</strong> produces on its next
          run — none of them touch schedule entries that already exist, and none of them restrict manual edits
          you make later in Manage, unless a control specifically says otherwise.
        </p>

        <h3>Generation window</h3>
        <p>
          The earliest and latest time the generator is allowed to place any class. Raising the end time also
          raises Manage&apos;s own display window if it was lower, so a later-running class generated under a
          new, later ceiling is never hidden from view.
        </p>
        <Callout type="warning">
          If the gap between start and end time is less than 10 hours 30 minutes, Setup shows a warning — not a
          block, just a warning — because a tighter window gives the generator less room and teacher time to
          work with, which tends to show up later as more unscheduled subjects rather than as an error here.
        </Callout>

        <h3>Early In, Early Out cutoff</h3>
        <p>
          Works together with each teacher&apos;s own <strong>Early Start, Early End</strong> opt-in (set in
          Teacher Availability). A teacher who starts at the generation window&apos;s earliest time on a given day
          cannot also have anything in session at or after this cutoff time, that same day.
        </p>

        <h3>Teachers Follow Generation Start &amp; End Time</h3>
        <p>
          Off by default. When on, the generator can start or end a teacher&apos;s class earlier or later than
          that teacher&apos;s own configured availability window, using the full generation window above instead.
          Breaks are still always respected either way — this only relaxes the start/end boundary, never breaks.
        </p>

        <h3>Lecture Subjects Stay Single Day</h3>
        <p>
          Off by default. When on, every lecture-only subject is scheduled as one single-day session, regardless
          of whatever delivery pattern is actually picked for it on the Subjects page. This is scoped to lecture
          subjects only — subjects with a lab component (comlab-style subjects) are never affected by this
          setting, and keep whatever split or combined pattern you configured for them.
        </p>

        <h3>Hourly Start Times Only</h3>
        <p>
          Off by default. When on, every class the generator places — lecture, lab, anything — starts exactly on
          the hour (7:00, 8:00, 9:00&hellip;), never on the half hour. Because of this, Gradus will refuse to turn
          this setting on if the generation window&apos;s own start or end time is not itself on the hour, and
          will refuse to change the generation window to a half-hour time while this setting is already on — both
          directions of the same rule are enforced, not just one.
        </p>
        <Callout type="warning">
          This setting only affects the automatic generator. It does not restrict manually dragging a class onto
          a half-hour slot in Manage afterward.
        </Callout>
      </div>

      <Pager currentHref="/super-admin/user-manual/scheduling-setup" />
    </>
  );
}
