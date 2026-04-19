import Image from "next/image";
import styles from "./section.module.css";
import { getHeroContent } from "./services/heroContentService";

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
          <p className={styles.eyebrow}>{content.eyebrow}</p>
          <h1 id="hero-title">{content.title}</h1>
          <p className={styles.description}>{content.description}</p>

          <div className={styles.actions}>
            {content.actions.map((action) => (
              <a
                className={`${styles.actionButton} ${getActionClass(action.variant)}`}
                href={action.href}
                key={action.label}
              >
                {action.label}
              </a>
            ))}
          </div>

          <ul className={styles.tagList}>
            {content.highlightTags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>

          <div className={styles.statsGrid}>
            {content.stats.map((stat) => (
              <article key={stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </article>
            ))}
          </div>
        </div>

        <aside aria-label="GRADUS workflow preview" className={styles.previewColumn}>
          <div className={styles.previewSurface}>
            <header>
              <p>Live Academic Workflow</p>
              <span>Policy-Safe</span>
            </header>

            <div className={styles.previewImageWrap}>
              <Image
                alt="GRADUS landing visual"
                className={styles.previewImage}
                fill
                priority
                sizes="(max-width: 979px) 92vw, 44vw"
                src="/images/landing-hero.jpg"
              />
              <div className={styles.previewImageOverlay}>
                <strong>Institutional-Scale Academic Control</strong>
                <p>Powered by PSU-inspired governance and policy-safe publication workflows.</p>
              </div>
            </div>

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

