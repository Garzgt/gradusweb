import styles from "./section.module.css";
import { getTrustHighlights } from "./services/trustGovernanceService";

export default function TrustGovernanceSection() {
  const highlights = getTrustHighlights();

  return (
    <section aria-labelledby="trust-governance-title" className={styles.section}>
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Trust And Governance</p>
          <h2 id="trust-governance-title">Academic credibility backed by transparent controls.</h2>
        </header>

        <div className={`${styles.grid} gradus-stagger-tilt`} style={{ "--gradus-stagger-step": "80ms" }}>
          {highlights.map((item, index) => (
            <article className={styles.card} key={item.id} style={{ "--gradus-index": index }}>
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

