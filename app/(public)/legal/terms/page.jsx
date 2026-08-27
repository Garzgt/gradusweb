import Link from "next/link";
import styles from "./page.module.css";

export const metadata = {
  title: "GRADUS | Terms & Recognition Criteria",
  description:
    "Terms of use for the GRADUS academic platform, and the criteria governing public academic recognition rankings.",
};

const termsSections = [
  {
    id: "acceptance",
    title: "1. Acceptance of Terms",
    body: (
      <p>
        By signing in to GRADUS, you agree to these Terms and to use the platform only for the
        academic purpose your role was granted for — scheduling, enrollment, advising, grading, or
        administration, as applicable. If you do not agree, do not use the platform; access is
        provisioned by your institution and can be reviewed or revoked by them at any time.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "2. Accounts & Responsibilities",
    body: (
      <>
        <p>Your account is issued to you individually and is not to be shared. You are responsible for:</p>
        <ul>
          <li>Keeping your credentials confidential and reporting suspected unauthorized access.</li>
          <li>Ensuring information you submit (grades, attendance, schedules, profile details) is accurate.</li>
          <li>Using only the features and data your assigned role grants access to.</li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "3. Acceptable Use",
    body: (
      <>
        <p>You agree not to:</p>
        <ul>
          <li>Attempt to access records, schedules, or grades outside your role&apos;s authorized scope.</li>
          <li>Submit, alter, or publish academic records outside your institution&apos;s approval workflow.</li>
          <li>Interfere with the platform&apos;s normal operation, including automated scraping or bulk data extraction.</li>
          <li>Use the platform to harass, misrepresent, or impersonate another person.</li>
        </ul>
      </>
    ),
  },
  {
    id: "academic-records",
    title: "4. Academic Records & Ownership",
    body: (
      <p>
        Academic records processed through GRADUS (schedules, enrollment, grades, and recognition
        outcomes) remain the property of your institution. GRADUS acts as the system of record on
        your institution&apos;s behalf and does not claim ownership over academic content. Grade
        changes after publication follow your institution&apos;s governance workflow and are logged
        for audit purposes.
      </p>
    ),
  },
  {
    id: "availability",
    title: "5. Platform Availability",
    body: (
      <p>
        We aim to keep GRADUS available and reliable, but scheduled maintenance, updates, or
        unforeseen issues may cause temporary downtime. Features such as the desktop and mobile
        applications may be released progressively; current availability is shown on the{" "}
        <Link href="/downloads">Downloads</Link> page.
      </p>
    ),
  },
  {
    id: "governance",
    title: "6. Role-Based Governance",
    body: (
      <p>
        Actions with academic consequence — publishing a schedule or finalizing grades — follow
        role-based workflows rather than a single unilateral action, by design, to preserve academic
        integrity. Public academic recognition (see{" "}
        <Link href="#recognition-criteria">Recognition Criteria</Link>) is the one exception: it is
        evaluated and published automatically by the system once grades are finalized, with no
        separate manual approval step.
      </p>
    ),
  },
  {
    id: "termination",
    title: "7. Termination",
    body: (
      <p>
        Your institution controls account provisioning and may suspend or revoke access at any time,
        including when your enrollment or employment ends, or in response to a violation of these
        Terms. Historical academic records tied to a deactivated account are retained under Section 7
        of the <Link href="/legal/privacy">Privacy Policy</Link>.
      </p>
    ),
  },
  {
    id: "liability",
    title: "8. Disclaimers & Limitation of Liability",
    body: (
      <p>
        GRADUS is provided on an &ldquo;as is&rdquo; basis. While we take reasonable care to keep
        academic data accurate and available, we are not liable for indirect or consequential loss
        arising from platform downtime, data entry errors made by platform users, or decisions made
        based on published records. Nothing in this section limits rights that cannot be limited under
        applicable law.
      </p>
    ),
  },
  {
    id: "changes",
    title: "9. Changes to These Terms",
    body: (
      <p>
        We may revise these Terms as GRADUS evolves. Material changes will update the &ldquo;Last
        updated&rdquo; date below. Continued use of the platform after a revision takes effect
        constitutes acceptance of the updated Terms.
      </p>
    ),
  },
];

const recognitionTiers = [
  {
    label: "President's Lister",
    gwaRange: "GWA 1.00 – 1.25",
    criteria:
      "Regular student status, every subject for the term graded, and no Failed, Incomplete (INC), or Dropped subjects.",
  },
  {
    label: "Dean's Lister",
    gwaRange: "GWA 1.26 – 1.75",
    criteria:
      "Regular student status, every subject for the term graded, and no Failed, Incomplete (INC), or Dropped subjects.",
  },
];

export default function Page() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>Legal</p>
        <h1>Terms &amp; Recognition Criteria</h1>
        <p className={styles.lede}>
          These Terms govern use of the GRADUS platform. The Recognition Criteria section explains
          how public academic achiever rankings are determined and published.
        </p>
        <div className={styles.actions}>
          <Link className={styles.primaryAction} href="#recognition-criteria">
            Jump to Recognition Criteria
          </Link>
          <Link className={styles.secondaryAction} href="/">
            Back to Landing
          </Link>
        </div>
        <p className={styles.updated}>Last updated: March 2026</p>
      </section>

      <section className={styles.content} aria-label="Terms of use sections">
        {termsSections.map((section) => (
          <article className={styles.block} id={section.id} key={section.id}>
            <h2>{section.title}</h2>
            {section.body}
          </article>
        ))}
      </section>

      <section
        aria-labelledby="recognition-criteria-title"
        className={styles.criteriaSection}
        id="recognition-criteria"
      >
        <div className={styles.criteriaHeader}>
          <p className={styles.kicker}>Public Academic Recognition</p>
          <h2 id="recognition-criteria-title">Recognition Criteria</h2>
          <p className={styles.lede}>
            Recognition is evaluated automatically by the system, not by manual review. The moment a
            student&apos;s last subject for a term is finalized, GRADUS checks the criteria below and
            publishes the result — there is no separate approval step in between.
          </p>
        </div>

        <div className={styles.tierGrid}>
          {recognitionTiers.map((tier) => (
            <article className={styles.tierCard} key={tier.label}>
              <h3>{tier.label}</h3>
              <p className={styles.tierGwa}>{tier.gwaRange}</p>
              <p>{tier.criteria}</p>
            </article>
          ))}
        </div>

        <div className={styles.criteriaBlock}>
          <h3>Eligibility requirements</h3>
          <ul>
            <li>Regular student status for the program and term.</li>
            <li>Every subject for the term has a finalized (posted) grade — none left in draft.</li>
            <li>No Failed, Incomplete (INC), or Dropped subjects for the term.</li>
            <li>General Weighted Average (GWA) for the term falls within a recognized honor band.</li>
          </ul>
        </div>

        <div className={styles.criteriaBlock}>
          <h3>How publication works</h3>
          <ol>
            <li>A teacher finalizes grades for a class on the GRADUS Desktop app.</li>
            <li>Once every subject a student is enrolled in for the term is finalized, the system automatically evaluates that student against the criteria above.</li>
            <li>Students who qualify are published to the public Achievers page — and to their own Recognition tab in the GRADUS mobile app — for that term and academic year.</li>
            <li>No student, teacher, or administrator manually approves individual entries; the check re-runs automatically as grades are posted.</li>
            <li>If you believe a published entry is incorrect, it can still be corrected or withdrawn on request — see Contact below.</li>
          </ol>
        </div>

        <div className={styles.criteriaBlock}>
          <h3>Privacy safeguards</h3>
          <p>
            Display names are masked by default on public recognition pages (for example,{" "}
            <em>&ldquo;A*** S***&rdquo;</em>). Only program, rank, and recognition tier are shown
            alongside a masked name unless a student has separately consented to full-name display.
            Sensitive identifiers — student numbers, contact details, and full grade breakdowns — are
            never published.
          </p>
        </div>

        <div className={styles.criteriaBlock} id="contact">
          <h3>Corrections &amp; disputes</h3>
          <p>
            If you believe a published ranking is incorrect, or want your entry removed, contact your
            registrar&apos;s office or{" "}
            <a href="mailto:support@gradus.college">support@gradus.college</a>. Corrections are
            applied at the source record and reflected on the next publication cycle.
          </p>
        </div>
      </section>
    </main>
  );
}
