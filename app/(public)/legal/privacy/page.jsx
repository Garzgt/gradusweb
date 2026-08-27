import Link from "next/link";
import styles from "./page.module.css";

export const metadata = {
  title: "GRADUS | Privacy Policy",
  description:
    "How GRADUS collects, uses, and protects academic and account data across scheduling, enrollment, grading, and recognition workflows.",
};

const sections = [
  {
    id: "information-we-collect",
    title: "1. Information We Collect",
    body: (
      <>
        <p>
          GRADUS collects information required to operate academic workflows for your institution,
          including:
        </p>
        <ul>
          <li>
            <strong>Account information</strong> — name, email address, role (student, teacher,
            department head, registrar, or administrator), and department or program affiliation.
          </li>
          <li>
            <strong>Academic records</strong> — enrollment, class schedules, attendance, grades, and
            curriculum data tied to your account.
          </li>
          <li>
            <strong>Usage data</strong> — sign-in activity and system actions logged for audit and
            governance purposes (see Section 3).
          </li>
          <li>
            <strong>Device and cookie data</strong> — limited technical data used to keep you signed
            in and remember basic preferences (see Section 5).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-information",
    title: "2. How We Use Information",
    body: (
      <>
        <p>Information collected through GRADUS is used only to operate the platform, specifically to:</p>
        <ul>
          <li>Generate and publish class, teacher, and room schedules.</li>
          <li>Process enrollment, grading, and academic standing records.</li>
          <li>Support role-based dashboards for students, teachers, and administrators.</li>
          <li>Publish policy-approved recognition outcomes (see the Terms and Recognition Criteria page).</li>
          <li>Maintain audit trails required for academic governance and dispute resolution.</li>
        </ul>
        <p>We do not sell personal data, and we do not use academic records for advertising.</p>
      </>
    ),
  },
  {
    id: "role-based-access",
    title: "3. Role-Based Access & Governance",
    body: (
      <p>
        Access to academic data is restricted by role. Students see only their own records. Teachers
        see records for sections and subjects assigned to them. Department heads and registrars see
        records within their own department or scope. Super administrators retain platform-wide access
        required for system governance, and sensitive actions (such as grade changes after
        publication, or account deactivation) are logged with the acting user, timestamp, and reason.
      </p>
    ),
  },
  {
    id: "data-sharing",
    title: "4. Data Sharing",
    body: (
      <>
        <p>
          GRADUS does not share personal or academic data with third parties for marketing purposes.
          Limited data may be shared with:
        </p>
        <ul>
          <li>Your institution&apos;s authorized academic and administrative staff, as required for their role.</li>
          <li>Service providers strictly necessary to operate the platform (e.g. hosting and email delivery), bound by confidentiality obligations.</li>
          <li>Regulatory or accrediting bodies, only when your institution is legally required to disclose records.</li>
        </ul>
      </>
    ),
  },
  {
    id: "public-recognition",
    title: "5. Public Recognition Pages",
    body: (
      <p>
        Public academic achiever rankings display only outcomes that have been reviewed and approved
        for publication by your institution. Display names are masked by default. Publication follows
        the criteria described on the{" "}
        <Link href="/legal/terms#recognition-criteria">Terms and Recognition Criteria</Link> page, and
        any published entry can be corrected or withdrawn by contacting your registrar&apos;s office.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "6. Cookies",
    body: (
      <p>
        GRADUS uses a small number of cookies: strictly necessary cookies to keep you signed in and
        protect your session, and preference cookies to remember choices such as your cookie consent
        selection. We do not use third-party advertising or tracking cookies. You can manage or clear
        cookies through your browser settings at any time; doing so may require you to sign in again.
      </p>
    ),
  },
  {
    id: "data-retention",
    title: "7. Data Retention",
    body: (
      <p>
        Academic records are retained for as long as required by your institution&apos;s academic
        record-keeping policy and applicable regulations. Account access is deactivated when a person
        leaves the institution or their role ends, while historical academic records tied to that
        account are retained separately to preserve the integrity of grade and enrollment history.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "8. Your Rights",
    body: (
      <>
        <p>
          Consistent with the Data Privacy Act of 2012 (Republic Act No. 10173) and its implementing
          rules, you may request to:
        </p>
        <ul>
          <li>Access a copy of the personal data GRADUS holds about you.</li>
          <li>Request correction of inaccurate or outdated personal information.</li>
          <li>Object to or request removal of your entry from public recognition pages.</li>
          <li>Ask how your data has been used or disclosed.</li>
        </ul>
        <p>
          Requests are handled through your institution&apos;s registrar or data protection officer, or
          by reaching us directly using the contact details below.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "9. Security",
    body: (
      <p>
        Access to GRADUS is protected by authentication and role-based permissions, and administrative
        actions on sensitive records are logged for audit purposes. No system can guarantee absolute
        security, but we apply reasonable technical and organizational safeguards appropriate to
        academic data.
      </p>
    ),
  },
  {
    id: "changes",
    title: "10. Changes to This Policy",
    body: (
      <p>
        We may update this policy as GRADUS evolves. Material changes will be reflected by updating
        the &ldquo;Last updated&rdquo; date below. Continued use of GRADUS after a change takes effect
        constitutes acknowledgement of the revised policy.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>Legal</p>
        <h1>Privacy Policy</h1>
        <p className={styles.lede}>
          This policy explains what information GRADUS collects across scheduling, enrollment,
          grading, and recognition workflows, and how that information is used and protected.
        </p>
        <div className={styles.actions}>
          <Link className={styles.primaryAction} href="/legal/terms">
            Terms &amp; Recognition Criteria
          </Link>
          <Link className={styles.secondaryAction} href="/">
            Back to Landing
          </Link>
        </div>
        <p className={styles.updated}>Last updated: March 2026</p>
      </section>

      <section className={styles.content} aria-label="Privacy policy sections">
        {sections.map((section) => (
          <article className={styles.block} id={section.id} key={section.id}>
            <h2>{section.title}</h2>
            {section.body}
          </article>
        ))}

        <article className={styles.block} id="contact">
          <h2>11. Contact</h2>
          <p>
            Questions about this policy or requests regarding your data can be sent to{" "}
            <a href="mailto:support@gradus.college">support@gradus.college</a>.
          </p>
        </article>
      </section>
    </main>
  );
}
