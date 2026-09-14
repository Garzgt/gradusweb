import styles from "./section.module.css";
import { getPublicAchieversData } from "./services/publicAchieversService";
import AchieverFilterProvider from "./components/AchieverFilterContext";
import AchieverFilterBar from "./components/AchieverFilterBar";
import AchieverResults from "./components/AchieverResults";
import AchieverAvatar from "./components/AchieverAvatar";

// 4 decimals — matches the Mobile app's GWA calculator precision (see
// gradeService.js computeTermGwa), which reduces tie collisions versus the
// old 2-decimal display.
function formatGwa(gwa) {
  return Number.isFinite(gwa) ? gwa.toFixed(4) : "—";
}

// Recognition tiers get their own pill colour instead of every row reading as
// the same grey text — President's and Dean's Lister are different
// achievements and the list previously gave no visual signal which was which.
function recognitionTier(label) {
  if (label === "President's Lister") return "presidents";
  if (label === "Dean's Lister") return "deans";
  return "other";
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
// (true here since it is derived from the stored rank, itself GWA-sorted).
// The `.N` suffix marks which tied member is listed first, for a stable
// display order only — it does not imply either is actually ahead, which is
// exactly what the tie note under the list now says out loud instead of
// leaving the reader to guess.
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
      isTied: tieCount > 1,
      rankLabel: tieCount === 1 ? String(ranks[index]) : `${ranks[index]}.${subIndex}`,
    };
  });
}

// `showHeading` renders the page header card. It stays a prop because this
// header carries the document's <h1> and a page dropping the section in under
// its own heading would end up with two — /achievers is currently the only
// consumer and defers its heading to here.
export default async function PublicAchieversSection({ filters = {}, showHeading = true }) {
  const data = await getPublicAchieversData(filters);
  const rankedAchievers = annotateRanks(data.achievers);
  const hasAchievers = data.achievers.length > 0;
  const hasTies = rankedAchievers.some((achiever) => achiever.isTied);

  // Podium membership is decided by displayRank <= 3, NOT by taking the first
  // three rows — exactly the rule the table's medal styling uses, so the two
  // can never decorate different people. Ties fall out of it correctly on
  // their own: two people tied at 1 produce two golds and no silver; a tie at
  // 2 produces two silvers and NO rank 3 at all (standard competition ranking
  // skips to 4), so that plinth simply does not render; a tie at 3 puts two
  // people on the bronze plinth.
  const podiumGroups = [1, 2, 3]
    .map((rank) => ({ rank, members: rankedAchievers.filter((a) => a.displayRank === rank) }))
    .filter((group) => group.members.length > 0);
  const podiumTotal = podiumGroups.reduce((total, group) => total + group.members.length, 0);

  return (
    <section
      aria-label={showHeading ? undefined : "Academic achiever rankings"}
      aria-labelledby={showHeading ? "public-achievers-title" : undefined}
      className={styles.section}
      id="achievers"
    >
      <div className={styles.container}>
        {showHeading && (
          <header className={styles.headerCard}>
            <div className={styles.headerTop}>
              <p className={styles.kicker}>Public Rankings</p>
              {data.activeTermLabel && (
                <span className={styles.termBadge}>{data.activeTermLabel}</span>
              )}
            </div>

            <div className={styles.headerBody}>
              <div className={styles.headerText}>
                <h1 id="public-achievers-title">Academic Achievers</h1>
                <p className={styles.headerLede}>
                  Published recognition for the term, evaluated automatically from finalized grades.
                </p>

                {/* Doubles as the key for the coloured pills in the Recognition
                    column — the bands come from the service so they cannot
                    drift from the logic that actually assigns a tier. Lives in
                    this column rather than across the card's foot so the text
                    side has enough weight to hold its own against the podium. */}
                <ul className={styles.tierLegend}>
                  {data.honorBands.map((band) => (
                    <li key={band.tier}>
                      <span className={styles.recognitionPill} data-tier={band.tier}>
                        {band.label}
                      </span>
                      <span className={styles.tierRange}>{band.range}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {hasAchievers && (
                <ol className={styles.podium} data-crowded={podiumTotal > 4 ? "true" : undefined}>
                  {podiumGroups.map((group) => (
                    <li className={styles.plinth} data-rank={group.rank} key={group.rank}>
                      <div className={styles.plinthMembers}>
                        {group.members.map((member) => (
                          <div className={styles.podiumPerson} key={member.achieverId}>
                            <AchieverAvatar
                              avatarUrl={member.avatarUrl}
                              displayName={member.displayName}
                            />
                            <p className={styles.podiumName}>{member.displayName}</p>
                            <p className={styles.podiumMeta}>
                              {member.program} · GWA {formatGwa(member.gwa)}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className={styles.plinthBase}>
                        <span>{group.rank}</span>
                        {group.members.length > 1 && <small>tied</small>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

          </header>
        )}

        <AchieverFilterProvider>
          <div className="gradus-reveal" style={{ "--gradus-delay": "60ms" }}>
            <AchieverFilterBar
              programOptions={data.controls.programOptions}
              resultCount={data.achievers.length}
              selectedProgram={data.controls.selectedProgram}
              selectedTerm={data.controls.selectedTerm}
              selectedYear={data.controls.selectedYear}
              termOptions={data.controls.termOptions}
              yearOptions={data.controls.yearOptions}
            />
          </div>

          <AchieverResults>
            {hasAchievers && (
              /* The entrance lives on this one container (see .rankTable in
                 the stylesheet), NOT on the rows and NOT through the shared
                 gradus-reveal/gradus-stagger classes. Measured: a per-row
                 stagger puts 25 will-change layers on screen at once, Chrome
                 queues that many composited animations, and rows trickle in
                 over ~40 seconds — row 21 was scheduled to start 37s after
                 load. A container-level, time-based animation is one layer,
                 finishes in 620ms, and cannot leave a row blank. */
              <div className={styles.rankTable}>
                <div aria-hidden="true" className={styles.listHeader}>
                  <span>Rank</span>
                  <span />
                  <span>Student</span>
                  <span className={styles.headerCenter}>Program</span>
                  <span className={styles.headerCenter}>GWA</span>
                  <span className={styles.headerEnd}>Recognition</span>
                </div>

                <ol className={styles.rankList}>
                  {rankedAchievers.map((achiever) => (
                    <li
                      data-podium={achiever.displayRank <= 3 ? achiever.displayRank : undefined}
                      key={achiever.achieverId}
                    >
                      <span
                        className={styles.listRank}
                        data-tied={achiever.isTied ? "true" : undefined}
                        title={achiever.isTied ? "Tied on GWA, shares this rank" : undefined}
                      >
                        {achiever.rankLabel}
                      </span>
                      <AchieverAvatar avatarUrl={achiever.avatarUrl} displayName={achiever.displayName} />
                      <div className={styles.listDetails}>
                        <span className={styles.listName}>{achiever.displayName}</span>
                        <span className={styles.listProgram}>{achiever.program}</span>
                        <span className={styles.listGwa}>
                          <span className={styles.gwaLabel}>GWA</span>
                          {formatGwa(achiever.gwa)}
                        </span>
                        <span className={styles.listRecognition}>
                          <span
                            className={styles.recognitionPill}
                            data-tier={recognitionTier(achiever.recognitionLabel)}
                          >
                            {achiever.recognitionLabel}
                          </span>
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {hasAchievers && hasTies && (
              <p className={styles.tieNote}>
                <span aria-hidden="true" className={styles.tieNoteMark}>
                  i
                </span>
                Ranks shown as 5.1 and 5.2 have exactly the same GWA and share that rank. The suffix is a
                listing order only and does not mean one placed ahead of the other.
              </p>
            )}

            {!hasAchievers && (
              <div className={styles.emptyState}>
                <span aria-hidden="true" className={styles.emptyIcon} />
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
          </AchieverResults>
        </AchieverFilterProvider>

        <div className={`${styles.metaRow} gradus-reveal`}>
          <a href={data.criteriaUrl}>View recognition criteria</a>
          <p>{data.disclaimer}</p>
        </div>
      </div>
    </section>
  );
}
