import { ArticleHero, Callout, Pager, Step, StepList, SubDivider } from "../components/ManualBits";
import styles from "../page.module.css";

export default function CurriculumManualPage() {
  return (
    <>
      <ArticleHero
        kicker="2 — Setup"
        title="Curriculum"
        lede="Three related pages: Departments (programs), Curriculum Versions, and Subjects. They build on each other in that order, so this page covers all three."
      />

      <div className={styles.articleBody}>
        <SubDivider label="Departments" />
        <h2>Departments</h2>
        <p>
          A department (shown in the app as &quot;Departments,&quot; stored internally as a program — BSIT, BSHM,
          BSBA, and so on) is the top-level grouping everything else in Gradus hangs off of: curriculum versions,
          subjects, sections, and which rooms a program is allowed to use.
        </p>
        <StepList>
          <Step n={1}>Go to <strong>Curriculum &gt; Departments</strong>.</Step>
          <Step n={2}>Click <strong>Add Department</strong>, give it a short code (like BSIT) and a full name, and optionally upload a logo.</Step>
          <Step n={3}>Save. A department with no curriculum version or subjects yet is fine — those come next.</Step>
        </StepList>
        <Callout type="tip">
          You will not create departments often — most schools set these up once and rarely touch them again.
          Curriculum Versions and Subjects are where the real term-to-term work happens.
        </Callout>

        <SubDivider label="Curriculum Versions" />
        <h2>Curriculum Versions</h2>
        <p>
          A curriculum version is one specific edition of a department&apos;s course map — for example,
          &quot;BSIT 2022 Curriculum.&quot; Schools revise their curriculum occasionally, and Gradus keeps every
          version around rather than overwriting the old one, so a student who started under an older curriculum
          can still be scheduled correctly against it.
        </p>
        <StepList>
          <Step n={1}>Go to <strong>Curriculum &gt; Curriculum Versions</strong>.</Step>
          <Step n={2}>Click <strong>Add Version</strong>, pick the department, name it, and optionally link it to the term it takes effect from.</Step>
          <Step n={3}>
            Mark it Active once it is ready to use. A version does not have to be active to exist — you can
            prepare next year&apos;s curriculum ahead of time without it affecting anything yet.
          </Step>
        </StepList>

        <SubDivider label="Subjects" />
        <h2>Subjects</h2>
        <p>
          Subjects belong to a curriculum version, and this is where the generator gets most of its real
          information: how many lecture and lab units a subject has, what year level and semester it belongs to,
          what delivery pattern it should use (single day, split across two days, or combined lecture and lab),
          and what kind of room it needs.
        </p>
        <StepList>
          <Step n={1}>Go to <strong>Curriculum &gt; Subjects</strong> and pick the department and curriculum version you are working in.</Step>
          <Step n={2}>Click <strong>Add Subject</strong>. Fill in the subject code, title, year level, semester, units, subject type, and delivery pattern.</Step>
          <Step n={3}>
            If the subject needs a specific kind of room (a computer lab, a kitchen, an open area for PE), set
            that here too — the generator uses this to pick a matching room automatically later.
          </Step>
          <Step n={4}>
            If this subject requires another subject to be finished first, add it as a prerequisite — Gradus only
            lets you pick prerequisites from the same department and curriculum version.
          </Step>
        </StepList>

        <Callout type="warning">
          The delivery pattern you pick here is not just cosmetic — it directly controls how the generator places
          the subject. A lecture-and-lab subject set to &quot;split&quot; will always be scheduled on two
          different days; set to &quot;combined,&quot; it becomes one longer same-day block instead. If a subject
          keeps landing on the schedule in a way you did not expect, check this setting first.
        </Callout>

        <h2>Importing subjects from a PDF</h2>
        <p>
          If your school already has a curriculum table in a PDF (the standard format most schools use), you do
          not have to type every subject in by hand. The Subjects page can read that PDF, show you a preview of
          what it found, and bulk-create every subject — including automatically linking prerequisites where the
          codes match — in one step.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual/curriculum" />
    </>
  );
}
