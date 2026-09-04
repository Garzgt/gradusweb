import Image from "next/image";
import styles from "./section.module.css";
import { getPlatformAccessCards } from "./services/platformAccessService";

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

export default function PlatformAccessSection() {
  const cards = getPlatformAccessCards();

  return (
    <section aria-labelledby="platform-access-title" className={styles.section}>
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Platform Access Hub</p>
          <h2 id="platform-access-title">Open GRADUS from the platform that fits each role.</h2>
          <p>
            Every access point uses the same governed workflow model while matching role-specific
            experience needs.
          </p>
        </header>

        <div className={`${styles.grid} gradus-stagger-swing`} style={{ "--gradus-stagger-step": "110ms" }}>
          {cards.map((card, index) => (
            <article className={styles.card} key={card.id} style={{ "--gradus-index": index }}>
              <div className={styles.cardMedia} style={card.imageBg ? { background: card.imageBg } : undefined}>
                <Image
                  alt={card.imageAlt}
                  className={`${styles.cardMediaImage} ${card.imageFit === "contain" ? styles.cardMediaImageContain : ""}`}
                  fill
                  sizes="(max-width: 780px) 100vw, 32vw"
                  src={card.imageSrc}
                />
              </div>

              <div className={styles.cardBody}>
                <header>
                  <p>{card.title}</p>
                  <span className={`${styles.statusBadge} ${getStatusClass(card.status)}`}>
                    {card.status}
                  </span>
                </header>

                <p className={styles.note}>{card.note}</p>

                <ul>
                  {card.metadata.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>

                {card.qrCodes ? (
                  <div className={styles.qrRow}>
                    {card.qrCodes.map((code) => (
                      <figure className={styles.qrItem} key={code.label}>
                        <Image alt={code.alt} height={76} src={code.src} width={76} />
                        <figcaption>{code.label}</figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}

                <a className={styles.action} href={card.actionHref}>
                  {card.actionLabel}
                </a>
              </div>
            </article>
          ))}
        </div>

        <p className={styles.metaHint}>
          Tip: Use the mobile app QR quick-install flow for faster student onboarding.
        </p>
      </div>
    </section>
  );
}

