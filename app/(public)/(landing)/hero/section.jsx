import styles from "./section.module.css";
import { getHeroContent } from "./services/heroContentService";
import HeroPreviewCarousel from "./HeroPreviewCarousel";

function getActionClass(variant) {
  if (variant === "primary") {
    return styles.actionPrimary;
  }

  if (variant === "secondary") {
    return styles.actionSecondary;
  }

  return styles.actionOutline;
}

export default function HeroSection() {
  const content = getHeroContent();

  return (
    <section aria-labelledby="hero-title" className={styles.hero} id="home">
      <div aria-hidden="true" className={styles.ambientLayer}>
        <span className={`${styles.orb} ${styles.orbOne}`} />
        <span className={`${styles.orb} ${styles.orbTwo}`} />
        <span className={`${styles.gridFade} ${styles.gridLeft}`} />
        <span className={`${styles.gridFade} ${styles.gridRight}`} />
      </div>

      <div className={styles.container}>
        <div className={styles.copyColumn}>
          <p className={`${styles.eyebrow} gradus-reveal`}>
            {content.eyebrow.split("·")[0].trim()}
            <span className={styles.eyebrowSuffix}>&nbsp;· {content.eyebrow.split("·")[1]?.trim()}</span>
          </p>
          <h1 className="gradus-reveal" id="hero-title" style={{ "--gradus-delay": "80ms" }}>
            {content.title}
          </h1>
          <p className={`${styles.description} gradus-reveal`} style={{ "--gradus-delay": "160ms" }}>
            {content.description}
          </p>

          <div className={`${styles.actions} gradus-reveal`} style={{ "--gradus-delay": "240ms" }}>
            {content.actions.map((action, index) => (
              <a
                className={`${styles.actionButton} ${getActionClass(action.variant)}`}
                href={action.href}
                key={action.label}
                style={{ "--gradus-delay": `${260 + index * 70}ms` }}
              >
                {action.label}
              </a>
            ))}
          </div>

          <ul className={`${styles.featureList} gradus-reveal`} style={{ "--gradus-delay": "275ms" }}>
            {content.highlightTags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>

          <div className={`${styles.trustProofBlock} gradus-reveal`} style={{ "--gradus-delay": "300ms" }}>
            <ul className={styles.trustProofChips}>
              <li>Policy-safe workflows</li>
              <li>Audit trail ready</li>
              <li>Role-based access</li>
            </ul>

            <div className={styles.trustProofMetrics}>
              {content.stats.slice(0, 2).map((stat) => (
                <article key={stat.value}>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </article>
              ))}
            </div>

            <div className={styles.trustProofFooter}>
              <ul className={styles.trustProofBadges}>
                <li>Audit Trail Ready</li>
                <li>Posted-only Visibility</li>
              </ul>
            </div>
          </div>

          <div className={`${styles.statsGrid} gradus-stagger`} style={{ "--gradus-stagger-step": "110ms" }}>
            {content.stats.map((stat, index) => (
              <article key={stat.label} style={{ "--gradus-index": index }}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </article>
            ))}
          </div>
        </div>

        <aside aria-label="GRADUS workflow preview" className={`${styles.previewColumn} gradus-reveal-right`} style={{ "--gradus-delay": "200ms" }}>
          <div className={styles.previewSurface}>
            <header>
              <p>Live Academic Workflow</p>
              <span>Policy-Safe</span>
            </header>

            <HeroPreviewCarousel />

            <div className={styles.previewLane}>
              <article>
                <h2>Scheduling</h2>
                <p>Conflict detection passed for section load and room usage.</p>
              </article>
              <article>
                <h2>Advising Plan</h2>
                <p>Advising drafts are prepared and printed for physical submission to main campus.</p>
              </article>
              <article>
                <h2>Grade Posting</h2>
                <p>Pending posting compliance checks before release.</p>
              </article>
              <article>
                <h2>Recognition</h2>
                <p>Top achiever publication is awaiting final institutional approval.</p>
              </article>
            </div>
          </div>

          <div className={styles.floatCard}>Deterministic Rules</div>
          <div className={styles.floatCardAlt}>Audit Trail Ready</div>
        </aside>
      </div>
    </section>
  );
}

