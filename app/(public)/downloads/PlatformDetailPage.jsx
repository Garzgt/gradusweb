import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "./platformDetail.module.css";
import { getDownloadCard } from "./services/downloadsService";

function getStatusClass(status) {
  const value = status.toLowerCase();

  if (value === "available") {
    return styles.statusAvailable;
  }

  if (value === "beta") {
    return styles.statusBeta;
  }

  return styles.statusSoon;
}

export default function PlatformDetailPage({ cardId }) {
  const card = getDownloadCard(cardId);

  if (!card) {
    notFound();
  }

  const screenshotClass =
    card.screenshotOrientation === "portrait" ? styles.screenshotPortrait : styles.screenshotLandscape;

  return (
    <main
      className={styles.page}
      style={{
        "--platform-accent": card.theme.accent,
        "--platform-accent-dark": card.theme.accentDark,
        "--platform-accent-bright": card.theme.accentBright,
        "--platform-accent-soft": card.theme.accentSoft,
        "--platform-icon-bg": card.theme.iconBg,
      }}
    >
      <div className={styles.topBar}>
        <Link className={styles.backLink} href="/downloads">
          ← All Platforms
        </Link>
      </div>

      <section aria-labelledby="app-title" className={`${styles.listing} gradus-reveal`}>
        <span className={styles.appIcon}>
          <Image alt={card.logoAlt} height={112} priority src={card.logoSrc} width={112} />
        </span>

        <div className={styles.listingMeta}>
          <p className={styles.category}>{card.category}</p>
          <h1 id="app-title">{card.title}</h1>
          <p className={styles.developer}>{card.developer}</p>

          <div className={styles.badgeRow}>
            <span className={`${styles.statusBadge} ${getStatusClass(card.status)}`}>{card.status}</span>
            {card.version ? <span className={styles.chip}>{card.version}</span> : null}
            {card.sizeLabel ? <span className={styles.chip}>{card.sizeLabel}</span> : null}
          </div>

          {card.available ? (
            <a className={styles.installButton} href={card.actionHref}>
              {card.actionLabel}
            </a>
          ) : (
            <span className={styles.installButtonDisabled}>{card.actionLabel}</span>
          )}
        </div>
      </section>

      <section aria-label="Screenshots" className={`${styles.screenshotSection} gradus-reveal`}>
        <h2>Screenshots</h2>
        <div
          className={`${styles.screenshotStrip} gradus-stagger-track`}
          style={{ "--gradus-stagger-step": "90ms" }}
        >
          {card.screenshots.map((shot, index) => (
            <figure
              className={`${styles.screenshotItem} ${screenshotClass}`}
              key={shot.alt}
              style={{ "--gradus-index": index }}
            >
              <Image
                alt={shot.alt}
                className={styles.screenshotImage}
                height={card.screenshotOrientation === "portrait" ? 400 : 220}
                src={shot.src}
                width={card.screenshotOrientation === "portrait" ? 200 : 340}
              />
            </figure>
          ))}
        </div>
      </section>

      <section className={`${styles.detailGrid} gradus-reveal`}>
        <div className={styles.aboutColumn}>
          <h2>About this app</h2>
          <p>{card.description}</p>

          <h3>What you can do</h3>
          <ul className={styles.featureList}>
            {card.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>

        <aside className={styles.requirementsCard}>
          <h3>Requirements</h3>
          <ul>
            {card.requirements.map((requirement) => (
              <li key={requirement}>{requirement}</li>
            ))}
          </ul>
        </aside>
      </section>
    </main>
  );
}
