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
      {/* No hero of its own: the section's header card carries the <h1> along
          with the term, the live counts and the tier legend, all derived from
          the one fetch it already makes. A hero here would either duplicate
          that or need a second query to say anything useful. */}
      <PublicAchieversSection
        filters={{ term: params?.term, year: params?.year, program: params?.program }}
      />
    </main>
  );
}
