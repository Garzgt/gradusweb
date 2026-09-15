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

// `showHeading` renders the top-three podium and the document's <h1>. It
// stays a prop because a page dropping this section in under its own heading
// would end up with two — /achievers is the only consumer and defers to here.
export default async function PublicAchieversSection({ filters = {}, showHeading = true }) {
  const data = await getPublicAchieversData(filters);
  const rankedAchievers = annotateRanks(data.achievers);
  const hasAchievers = data.achievers.length > 0;

  // The published ranking is a fixed frame of 25 places. Until the term fills
  // them, the empty ones are rendered as open slots rather than collapsed
  // away — a podium showing a single person reads as a broken component, not
  // as "two places still open".
  const TOP_N = 25;
  const PODIUM_RANKS = [1, 2, 3];

  // Podium membership is decided by displayRank <= 3, and the table below is
  // the exact complement of that same predicate — so nobody appears twice and
  // no rank can fall through the gap between them. Ties resolve on their own:
  // two people tied at 1 give two golds and no silver; a tie at 2 gives two
  // silvers and NO rank 3 at all (standard competition ranking skips to 4);
  // a tie at 3 puts two people on the bronze plinth and the table then starts
  // at 5, not 4.
  const podiumSlots = PODIUM_RANKS.map((rank) => {
    const members = rankedAchievers.filter((a) => a.displayRank === rank);
    if (members.length > 0) return { rank, members, isOpen: false };

    // Nobody at this rank, for one of two very different reasons — and only
    // one of them deserves a placeholder. Either the term has not produced
    // enough achievers yet (an open slot, someone can still take it), or the
    // rank was genuinely skipped by a tie above it: 1, 2, 2 means there is no
    // 3rd place at all, and inviting someone into it would be a lie. The
    // count is what separates them.
    return rankedAchievers.length < rank ? { rank, members: [], isOpen: true } : null;
  }).filter(Boolean);
  const podiumTotal = podiumSlots.reduce((total, slot) => total + slot.members.length, 0);

  const listAchievers = rankedAchievers.filter((achiever) => achiever.displayRank > 3);
  // Places 4..25 that nobody holds yet. Derived from the real count, so every
  // one of these turns into a real row the moment its grades are finalized.
  const openRowCount = Math.max(0, TOP_N - PODIUM_RANKS.length - listAchievers.length);
  const hasListRows = listAchievers.length > 0 || openRowCount > 0;
  // Only the rows actually still on screen can show a `.N` suffix, so the note
  // that explains the suffix keys off those, not off the full set.
  const hasTies = listAchievers.some((achiever) => achiever.isTied);

  return (
    <section
      aria-label={showHeading && hasAchievers ? undefined : "Academic achiever rankings"}
      aria-labelledby={showHeading && hasAchievers ? "public-achievers-title" : undefined}
      className={styles.section}
      id="achievers"
    >
      <div className={styles.container}>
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
          {showHeading && hasAchievers && (
            <header className={styles.podiumBlock}>
              {/* Sits under the filter bar, inside the results pane on purpose:
                  the top three change with the filter just like the table does,
                  so the podium has to dim and go inert during an in-flight
                  change too. Left outside, it would stay bright and live while
                  showing a stale top three. The heading stays in the document
                  (visually hidden) so the page is not left without one. */}
              <h1 className={styles.srOnly} id="public-achievers-title">
                Academic Achievers
              </h1>

              <ol className={styles.podium} data-crowded={podiumTotal > 4 ? "true" : undefined}>
                {podiumSlots.map((slot) => (
                  <li
                    className={styles.plinth}
                    data-open={slot.isOpen ? "true" : undefined}
                    data-rank={slot.rank}
                    key={slot.rank}
                  >
                    <div className={styles.plinthMembers}>
                      {slot.isOpen ? (
                        <div className={styles.podiumPerson}>
                          <span aria-hidden="true" className={styles.avatarFrame} data-open="true">
                            ?
                          </span>
                          <p aria-hidden="true" className={styles.podiumName}>
                            ??
                          </p>
                          <p aria-hidden="true" className={styles.podiumMeta}>
                            ?? · GWA ??
                          </p>
                          <span className={styles.srOnly}>
                            {`Place ${slot.rank} has not been awarded yet`}
                          </span>
                          <span aria-hidden="true" className={styles.recognitionPill} data-tier="open">
                            Open slot
                          </span>
                        </div>
                      ) : (
                        slot.members.map((member) => (
                          <div className={styles.podiumPerson} key={member.achieverId}>
                            <AchieverAvatar
                              avatarUrl={member.avatarUrl}
                              displayName={member.displayName}
                            />
                            <p className={styles.podiumName}>{member.displayName}</p>
                            <p className={styles.podiumMeta}>
                              {member.program} · GWA {formatGwa(member.gwa)}
                            </p>
                            <span
                              className={styles.recognitionPill}
                              data-tier={recognitionTier(member.recognitionLabel)}
                            >
                              {member.recognitionLabel}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className={styles.plinthBase}>
                      <span>{slot.rank}</span>
                      {slot.members.length > 1 && <small>tied</small>}
                    </div>
                  </li>
                ))}
              </ol>
            </header>
          )}

            {hasAchievers && hasListRows && (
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
                  {listAchievers.map((achiever) => (
                    <li key={achiever.achieverId}>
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

                  {/* Places nobody holds yet. Every cell is aria-hidden and a
                      single visually hidden line carries the meaning instead —
                      a screen reader reading "question mark, question mark"
                      twenty-two times would be worse than useless. */}
                  {Array.from({ length: openRowCount }, (_, index) => (
                    <li data-open="true" key={`open-slot-${index}`}>
                      <span className={styles.srOnly}>Ranking place not yet awarded</span>
                      <span aria-hidden="true" className={styles.listRank} data-open="true">
                        ?
                      </span>
                      <span aria-hidden="true" className={styles.avatarFrame} data-open="true">
                        ?
                      </span>
                      <div aria-hidden="true" className={styles.listDetails}>
                        <span className={styles.listName}>??</span>
                        <span className={styles.listProgram}>??</span>
                        <span className={styles.listGwa}>
                          <span className={styles.gwaLabel}>GWA</span>??
                        </span>
                        <span className={styles.listRecognition}>
                          <span className={styles.recognitionPill} data-tier="open">
                            Open slot
                          </span>
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {hasTies && (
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
