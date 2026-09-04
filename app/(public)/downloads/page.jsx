import Image from "next/image";
import Link from "next/link";
import styles from "./page.module.css";
import { getDownloadCards } from "./services/downloadsService";

export const metadata = {
  title: "GRADUS | Downloads",
  description: "Get the GRADUS Teacher Desktop app or the GRADUS Student Mobile app.",
};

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

export default function Page() {
  const cards = getDownloadCards();

  return (
    <main className={styles.page}>
      <div aria-hidden="true" className={styles.ambientLayer}>
        <span className={`${styles.orb} ${styles.orbOne} gradus-float`} />
        <span className={`${styles.orb} ${styles.orbTwo} gradus-float`} />
      </div>

      <section aria-labelledby="downloads-title" className={styles.hero}>
        <p className={`${styles.kicker} gradus-reveal`}>GRADUS Platform Releases</p>
        <h1 className="gradus-reveal" id="downloads-title" style={{ "--gradus-delay": "80ms" }}>
          Get GRADUS on your device.
        </h1>
        <p className={`${styles.heroLead} gradus-reveal`} style={{ "--gradus-delay": "160ms" }}>
          Pick a platform for the full listing — screenshots, features, and the install link.
        </p>

        <div className={`${styles.heroActions} gradus-reveal`} style={{ "--gradus-delay": "220ms" }}>
          <Link className={styles.heroActionPrimary} href="/">
            Back to Landing
          </Link>
        </div>
      </section>

      <section
        aria-label="Available platforms"
        className={`${styles.appGrid} gradus-stagger-swing`}
        style={{ "--gradus-stagger-step": "130ms" }}
      >
        {cards.map((card, index) => (
          <Link
            className={styles.appTile}
            href={`/downloads/${card.id}`}
            key={card.id}
            style={{
              "--gradus-index": index,
              "--platform-accent": card.theme.accent,
              "--platform-accent-dark": card.theme.accentDark,
              "--platform-accent-bright": card.theme.accentBright,
              "--platform-accent-soft": card.theme.accentSoft,
              "--platform-icon-bg": card.theme.iconBg,
            }}
          >
            <div className={styles.appTileGlow} />

            <span className={styles.appTileIcon}>
              <Image alt={card.logoAlt} height={76} src={card.logoSrc} width={76} />
            </span>

            <span className={styles.appTileBody}>
              <span className={styles.appTileHeader}>
                <strong>{card.title}</strong>
                <span className={`${styles.statusBadge} ${getStatusClass(card.status)}`}>
                  {card.status}
                </span>
              </span>
              <span className={styles.appTileDeveloper}>{card.developer}</span>
              <span className={styles.appTileTagline}>{card.tagline}</span>

              <span className={styles.appTileFeatures}>
                {card.features.slice(0, 2).map((feature) => (
                  <span key={feature}>{feature}</span>
                ))}
              </span>

              <span className={styles.appTileMeta}>
                {card.version ? <span>{card.version}</span> : null}
                {card.sizeLabel ? <span>{card.sizeLabel}</span> : null}
              </span>
            </span>

            <span className={styles.appTilePreview}>
              <Image
                alt=""
                aria-hidden="true"
                height={168}
                src={card.screenshots[0].src}
                width={96}
              />
            </span>

            <span className={styles.appTileCta}>
              View listing
              <span aria-hidden="true" className={styles.appTileArrow}>
                →
              </span>
            </span>
          </Link>
        ))}
      </section>
    </main>
  );
}
