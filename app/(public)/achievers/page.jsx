import PublicAchieversSection from "../(landing)/public-achievers/section";
import styles from "./page.module.css";

export const metadata = {
  title: "GRADUS | Public Achievers Rankings",
  description:
    "Published academic achiever rankings with policy-safe display fields for public viewing.",
};

export default function Page() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>Public Rankings</p>
        <h1>Academic Achievers</h1>
        <p>
          Browse policy-safe published rankings and recognition highlights across supported
          departments.
        </p>
        <div className={styles.actions}>
          <a className={styles.primaryAction} href="#achievers">
            Jump to Rankings
          </a>
          <a className={styles.secondaryAction} href="/">
            Back to Landing
          </a>
        </div>
      </section>

      <PublicAchieversSection />
    </main>
  );
}
