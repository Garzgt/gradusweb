import Image from "next/image";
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
          <p className={`${styles.eyebrow} gradus-reveal`}>{content.eyebrow}</p>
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

          <ul className={`${styles.tagList} gradus-stagger`} style={{ "--gradus-stagger-step": "70ms" }}>
            {content.highlightTags.map((tag, index) => (
              <li key={tag} style={{ "--gradus-index": index }}>
                {tag}
              </li>
            ))}
          </ul>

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

            <div className={styles.previewLogos}>
              <Image alt="Pampanga State University seal" height={34} src="/images/psu-logo.png" width={34} />
              <Image alt="GRADUS product logo" height={34} src="/images/gradus-logo-new.png" width={34} />
            </div>

            <div className={styles.previewLane}>
              <article>
                <h2>Scheduling</h2>
                <p>Conflict detection passed for section load and room usage.</p>
              </article>
              <article>
                <h2>Enrollment</h2>
                <p>Irregular plans are queued for coordinator validation.</p>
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

