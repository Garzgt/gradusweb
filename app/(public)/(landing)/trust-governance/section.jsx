import styles from "./section.module.css";
import { getTrustHighlights } from "./services/trustGovernanceService";

export default function TrustGovernanceSection() {
  const highlights = getTrustHighlights();

  return (
    <section aria-labelledby="trust-governance-title" className={styles.section}>
      <div className={styles.container}>
        <header className={styles.heading}>
          <p className={styles.kicker}>Trust And Governance</p>
          <h2 id="trust-governance-title">Academic credibility backed by transparent controls.</h2>
        </header>

        <div className={styles.grid}>
          {highlights.map((item) => (
            <article className={styles.card} key={item.id}>
              <span aria-hidden="true" className={styles.icon}>
                •
              </span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

