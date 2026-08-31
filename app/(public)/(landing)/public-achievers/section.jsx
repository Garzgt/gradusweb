import styles from "./section.module.css";
import { getPublicAchieversData } from "./services/publicAchieversService";
import AchieverFilterBar from "./components/AchieverFilterBar";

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

function getInitials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function AchieverAvatar({ avatarUrl, displayName }) {
  if (avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- external Supabase Storage URLs, not local assets
    return <img className={styles.avatar} src={avatarUrl} alt="" />;
  }
  return (
    <span className={styles.avatar} aria-hidden="true">
      {getInitials(displayName)}
    </span>
  );
}

export default async function PublicAchieversSection({ filters = {} }) {
  const data = await getPublicAchieversData(filters);
  const topThree = data.achievers.slice(0, 3);
  const remaining = data.achievers.slice(3);
  const hasAchievers = data.achievers.length > 0;
  const hasHonorRoll = data.honorRoll.length > 0;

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

        <AchieverFilterBar
          termOptions={data.controls.termOptions}
          yearOptions={data.controls.yearOptions}
          programOptions={data.controls.programOptions}
          selectedTerm={data.controls.selectedTerm}
          selectedYear={data.controls.selectedYear}
          selectedProgram={data.controls.selectedProgram}
          updatedAtLabel={data.updatedAt}
        />

        {hasAchievers && (
          <>
            <div className={`${styles.topThreeGrid} gradus-stagger-rise`} style={{ "--gradus-stagger-step": "120ms" }}>
              {topThree.map((achiever, index) => (
                <article className={styles.topCard} data-rank={achiever.rank} key={achiever.achieverId} style={{ "--gradus-index": index }}>
                  <AchieverAvatar avatarUrl={achiever.avatarUrl} displayName={achiever.displayName} />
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
                      <AchieverAvatar avatarUrl={achiever.avatarUrl} displayName={achiever.displayName} />
                      <div className={styles.listDetails}>
                        <span className={styles.listName}>{achiever.displayName}</span>
                        <span className={styles.listMeta}>{achiever.program}</span>
                        <span className={styles.listMeta}>{achiever.recognitionLabel}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </>
        )}

        {hasHonorRoll && (
          <>
            <p className={styles.rankListTitle}>Honor Roll</p>
            <ul className={styles.honorRollList}>
              {data.honorRoll.map((achiever) => (
                <li key={achiever.achieverId} className={styles.honorRollItem}>
                  <AchieverAvatar avatarUrl={achiever.avatarUrl} displayName={achiever.displayName} />
                  <div className={styles.listDetails}>
                    <span className={styles.listName}>{achiever.displayName}</span>
                    <span className={styles.listMeta}>{achiever.program}</span>
                  </div>
                  <span className={styles.honorRollBadge}>{achiever.recognitionLabel}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        {!hasAchievers && !hasHonorRoll && (
          <div className={styles.emptyState}>
            <strong>
              {data.isFiltered
                ? "No achievers match these filters."
                : `No published ranking yet${data.activeTermLabel ? ` for ${data.activeTermLabel}` : ""}.`}
            </strong>
            <p>
              {data.isFiltered
                ? "Try a different term, academic year, or program."
                : "Recognition is evaluated automatically once every subject a student is enrolled in for the term has a finalized grade — no manual review step is involved. Check back once grades for the term have been posted."}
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
