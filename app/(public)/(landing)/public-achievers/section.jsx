import styles from "./section.module.css";
import { getPublicAchieversData } from "./services/publicAchieversService";
import AchieverFilterBar from "./components/AchieverFilterBar";
import AchieverAvatar from "./components/AchieverAvatar";

// 4 decimals — matches the Mobile app's GWA calculator precision (see
// gradeService.js computeTermGwa), which reduces tie collisions versus the
// old 2-decimal display.
function formatGwa(gwa) {
  return Number.isFinite(gwa) ? gwa.toFixed(4) : "—";
}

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

// Standard competition ranking ("1224"): an exact GWA tie (compared as
// displayed, 4 decimals) shares the same rank, and the next distinct rank
// skips ahead by however many tied — e.g. 1, 2, 3, 3, 5. This is fairer
// than breaking ties arbitrarily (alphabetically or otherwise): nobody in
// a tied group is declared better than the other, and whoever follows
// still gets a rank that reflects how many people are genuinely at or
// above them. Computed fresh from whatever list is passed in (global Top
// 25 or a department-filtered view) rather than the stored DB rank column,
// for the same reason the 1st/2nd/3rd badges use local position — a
// department filter must show that department's own standing, not sparse
// global rank numbers. Requires achievers to already be GWA-ascending
// (true here since it's derived from the stored rank, itself GWA-sorted).
// The `.N` suffix marks which tied member is listed first, for a stable
// display order only — it does not imply either is actually ahead.
function annotateRanks(achievers) {
  const ranks = achievers.map((achiever, index) => {
    if (index === 0) return 1;
    const tiedWithPrev = formatGwa(achiever.gwa) === formatGwa(achievers[index - 1].gwa);
    return tiedWithPrev ? -1 : index + 1;
  });
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] === -1) ranks[i] = ranks[i - 1];
  }

  return achievers.map((achiever, index) => {
    const tieCount = ranks.filter((r) => r === ranks[index]).length;
    const subIndex = ranks.slice(0, index + 1).filter((r) => r === ranks[index]).length;
    return {
      ...achiever,
      displayRank: ranks[index],
      rankLabel: tieCount === 1 ? String(ranks[index]) : `${ranks[index]}.${subIndex}`,
    };
  });
}

export default async function PublicAchieversSection({ filters = {} }) {
  const data = await getPublicAchieversData(filters);
  const rankedAchievers = annotateRanks(data.achievers);
  // Podium is "everyone at displayRank <= 3", not a fixed slice(0, 3) — a
  // tie at 3rd means the podium can hold more than 3 cards, which is the
  // fair outcome: hiding a genuinely tied achiever to keep exactly 3 cards
  // would itself be unfair to them.
  const topThree = rankedAchievers.filter((achiever) => achiever.displayRank <= 3);
  const remaining = rankedAchievers.filter((achiever) => achiever.displayRank > 3);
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
                <article className={styles.topCard} data-rank={achiever.displayRank} key={achiever.achieverId} style={{ "--gradus-index": index }}>
                  <AchieverAvatar avatarUrl={achiever.avatarUrl} displayName={achiever.displayName} />
                  <span className={`${styles.rankBadge} ${getRankClass(achiever.displayRank)}`}>
                    {achiever.displayRank === 1 ? "1st" : achiever.displayRank === 2 ? "2nd" : "3rd"}
                  </span>
                  <h3>{achiever.displayName}</h3>
                  <p>{achiever.program}</p>
                  <span className={styles.gwaChip}>GWA {formatGwa(achiever.gwa)}</span>
                  <small>{achiever.recognitionLabel}</small>
                </article>
              ))}
            </div>

            {remaining.length > 0 && (
              <>
                <p className={styles.rankListTitle}>Extended Rankings</p>
                <ol className={styles.rankList} start={remaining[0].displayRank}>
                  {remaining.map((achiever, index) => (
                    <li key={achiever.achieverId}>
                      <span className={styles.listRank}>{achiever.rankLabel}</span>
                      <AchieverAvatar avatarUrl={achiever.avatarUrl} displayName={achiever.displayName} />
                      <div className={styles.listDetails}>
                        <span className={styles.listName}>{achiever.displayName}</span>
                        <span className={styles.listMeta}>{achiever.program}</span>
                        <span className={styles.listMeta}>GWA {formatGwa(achiever.gwa)}</span>
                        <span className={styles.listMeta}>{achiever.recognitionLabel}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </>
        )}

        {!hasAchievers && (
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
