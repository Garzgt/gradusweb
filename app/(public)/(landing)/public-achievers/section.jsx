import Image from "next/image";
import styles from "./section.module.css";
import { getPublicAchieversData } from "./services/publicAchieversService";

function getRankClass(rank) {
  if (rank === 1) {
    return styles.rankGold;
  }

  if (rank === 2) {
    return styles.rankSilver;
  }

  if (rank === 3) {
    return styles.rankBronze;
  }

  return styles.rankDefault;
}

export default function PublicAchieversSection() {
  const data = getPublicAchieversData();
  const topThree = data.achievers.slice(0, 3);
  const remaining = data.achievers.slice(3);
  const publishedCount = data.achievers.length;

  return (
    <section aria-labelledby="public-achievers-title" className={styles.section} id="achievers">
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Public Academic Achievers</p>
          <h2 id="public-achievers-title">Policy-safe recognition highlights for published outcomes.</h2>
          <div className={styles.headingMeta}>
            <span>Hall of Honors</span>
            <span>Published Rankings</span>
            <span>Policy-Verified</span>
          </div>
        </header>

        <div className={styles.sectionVisual}>
          <Image
            alt="Academic achiever recognition visual"
            className={styles.sectionVisualImage}
            fill
            sizes="(max-width: 920px) 100vw, 78vw"
            src="/images/AcademicVisual/Temporary.png"
          />
          <div className={styles.sectionVisualOverlay}>
            <strong>Recognition Board</strong>
            <span>Published term outcomes with policy-safe display fields</span>
            <small>{publishedCount} ranked achievers published</small>
          </div>
        </div>

        <div className={styles.controls}>
          <label>
            Term
            <select defaultValue={data.controls.termOptions[1]}>
              {data.controls.termOptions.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </label>

          <label>
            Academic Year
            <select defaultValue={data.controls.yearOptions[0]}>
              {data.controls.yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <label>
            Program
            <select defaultValue={data.controls.programOptions[0]}>
              {data.controls.programOptions.map((program) => (
                <option key={program} value={program}>
                  {program}
                </option>
              ))}
            </select>
          </label>

          <p>Updated: {data.updatedAt}</p>
        </div>

        <div className={`${styles.topThreeGrid} gradus-stagger-rise`} style={{ "--gradus-stagger-step": "120ms" }}>
          {topThree.map((achiever, index) => (
            <article className={styles.topCard} data-rank={achiever.rank} key={achiever.achieverId} style={{ "--gradus-index": index }}>
              <span className={`${styles.rankBadge} ${getRankClass(achiever.rank)}`}>
                {achiever.rank === 1 ? "1st" : achiever.rank === 2 ? "2nd" : "3rd"}
              </span>
              <h3>{achiever.displayName}</h3>
              <p>{achiever.program}</p>
              <small>{achiever.recognitionLabel}</small>
            </article>
          ))}
        </div>

        <p className={styles.rankListTitle}>Extended Rankings</p>

        <ol className={styles.rankList} start={4}>
          {remaining.map((achiever) => (
            <li key={achiever.achieverId}>
              <span className={styles.listRank}>{achiever.rank}</span>
              <span>{achiever.displayName}</span>
              <span>{achiever.program}</span>
              <span>{achiever.recognitionLabel}</span>
            </li>
          ))}
        </ol>

        <div className={styles.metaRow}>
          <a href={data.criteriaUrl}>View recognition criteria</a>
          <p>{data.disclaimer}</p>
        </div>
      </div>
    </section>
  );
}

