import Link from "next/link";
import PublicAchieversSection from "../(landing)/public-achievers/section";
import styles from "./page.module.css";

export const metadata = {
  title: "GRADUS | Public Achievers Rankings",
  description:
    "Published academic achiever rankings with policy-safe display fields for public viewing.",
};

export default async function Page({ searchParams }) {
  const params = await searchParams;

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
          <Link className={styles.secondaryAction} href="/">
            Back to Landing
          </Link>
        </div>
      </section>

      <PublicAchieversSection filters={{ term: params?.term, year: params?.year, program: params?.program }} />
    </main>
  );
}
