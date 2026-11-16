import Link from "next/link";
import { ArticleHero, Callout, Pager } from "./components/ManualBits";
import { MANUAL_SECTIONS } from "./manualSections";
import styles from "./page.module.css";

export default function UserManualPage() {
  const steps = MANUAL_SECTIONS.filter((s) => s.number);

  return (
    <>
      <ArticleHero
        kicker="User Manual"
        title="Welcome to Gradus"
        lede="This manual walks a brand new admin through the entire class scheduling workflow, start to finish, in the order you actually need to do things."
      />

      <div className={styles.articleBody}>
        <h2>What Gradus does</h2>
        <p>
          Gradus is the academic governance system that turns your school&apos;s curriculum, teachers, rooms, and
          sections into a real, conflict-free weekly class schedule. Instead of building a schedule by hand in a
          spreadsheet, you configure the pieces once (what subjects exist, who teaches them, which rooms are
          available) and let the generator build the schedule for you. You then review, adjust, and publish it.
        </p>

        <h2>Why the order matters</h2>
        <p>
          Every one of the pages below depends on the ones before it already having real data in them. The
          generator cannot schedule a class if the subject does not exist yet, or if no teacher is assigned to
          teach it, or if there is no active academic term to schedule into. That is why this manual (and the
          sidebar on the left) is ordered the way it is — follow it top to bottom the first time through, and you
          will never hit a page that asks for something you have not set up yet.
        </p>

        <Callout type="tip">
          You do not have to redo this setup every term. Academic Terms has a &quot;carry over data&quot; feature
          that copies teacher availability and subject assignments from a previous term into a new one, so after
          your first term you will mostly be creating a new term and generating, not rebuilding everything from
          scratch.
        </Callout>

        <h2>The order, at a glance</h2>
        <ol>
          {steps.map((s) => (
            <li key={s.href}>
              <Link href={s.href}><strong>{s.label}</strong></Link>
            </li>
          ))}
        </ol>

        <h2>How to use this manual</h2>
        <p>
          Use the sidebar on the left to jump to any section — it stays with you as you move through the app&apos;s
          own pages, so you can keep this manual open in one tab and the real Gradus page in another. Each section
          explains not just what to click, but why it works that way, since a few of Gradus&apos;s rules (like how
          Weekly Class Days and Block Class Days interact, or why some settings only affect the automatic generator
          and not manual edits) are not obvious from the screen alone.
        </p>
        <p>
          In a hurry, or just want the whole thing in one continuous sequence instead of page by page? The{" "}
          <Link href="/super-admin/user-manual/full-walkthrough"><strong>Full Walkthrough</strong></Link> page
          walks the entire workflow start to finish, including exporting the finished schedule at the end — each
          deep-dive page below still has more detail on its own stop along that path.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual" />
    </>
  );
}
