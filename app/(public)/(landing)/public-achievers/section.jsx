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

export default async function PublicAchieversSection() {
  const data = await getPublicAchieversData();
  const topThree = data.achievers.slice(0, 3);
  const remaining = data.achievers.slice(3);
  const hasAchievers = data.achievers.length > 0;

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

          <p>{data.updatedAt ? `Updated: ${data.updatedAt}` : "Not yet published for this term"}</p>
        </div>

        {hasAchievers ? (
          <>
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

            {remaining.length > 0 && (
              <>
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
              </>
            )}
          </>
        ) : (
          <div className={styles.emptyState}>
            <strong>No published ranking yet{data.activeTermLabel ? ` for ${data.activeTermLabel}` : ""}.</strong>
            <p>
              Recognition is evaluated automatically once every subject a student is enrolled in for
              the term has a finalized grade — no manual review step is involved. Check back once
              grades for the term have been posted.
            </p>
          </div>
        )}

        <div className={styles.metaRow}>
          <a href={data.criteriaUrl}>View recognition criteria</a>
          <p>{data.disclaimer}</p>
        </div>
      </div>
    </section>
  );
}

