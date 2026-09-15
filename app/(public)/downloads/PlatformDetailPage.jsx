import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ScreenshotGallery from "./ScreenshotGallery";
import styles from "./platformDetail.module.css";
import { getDownloadCard, getDownloadCards } from "./services/downloadsService";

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

function CheckIcon() {
  return (
    <svg aria-hidden="true" className={styles.checkIcon} fill="none" height="19" viewBox="0 0 20 20" width="19">
      <circle cx="10" cy="10" fill="currentColor" opacity="0.14" r="10" />
      <path
        d="M6 10.4l2.6 2.6L14.2 7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

const REQUIREMENT_ICONS = {
  "Operating System": (props) => (
    <svg fill="none" height="17" viewBox="0 0 20 20" width="17" {...props}>
      <rect height="12" rx="1.6" stroke="currentColor" strokeWidth="1.6" width="16" x="2" y="2" />
      <path d="M7 17h6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  ),
  Storage: (props) => (
    <svg fill="none" height="17" viewBox="0 0 20 20" width="17" {...props}>
      <rect height="6" rx="1.4" stroke="currentColor" strokeWidth="1.6" width="16" x="2" y="3" />
      <rect height="6" rx="1.4" stroke="currentColor" strokeWidth="1.6" width="16" x="2" y="11" />
      <circle cx="5.4" cy="6" fill="currentColor" r="0.9" />
      <circle cx="5.4" cy="14" fill="currentColor" r="0.9" />
    </svg>
  ),
  Memory: (props) => (
    <svg fill="none" height="17" viewBox="0 0 20 20" width="17" {...props}>
      <rect height="10" rx="1.4" stroke="currentColor" strokeWidth="1.6" width="10" x="5" y="5" />
      <path
        d="M8 5V2M12 5V2M8 18v-3M12 18v-3M5 8H2M5 12H2M18 8h-3M18 12h-3"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.4"
      />
    </svg>
  ),
  Permissions: (props) => (
    <svg fill="none" height="17" viewBox="0 0 20 20" width="17" {...props}>
      <path
        d="M10 2l6.5 2.5v4.7c0 4-2.7 6.9-6.5 8.3-3.8-1.4-6.5-4.3-6.5-8.3V4.5L10 2z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
      <path
        d="M7.2 10.2l1.9 1.9 3.7-3.9"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  ),
  Network: (props) => (
    <svg fill="none" height="17" viewBox="0 0 20 20" width="17" {...props}>
      <path d="M3 8a10 10 0 0 1 14 0" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
      <path d="M5.8 11a6 6 0 0 1 8.4 0" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
      <circle cx="10" cy="15" fill="currentColor" r="1.4" />
    </svg>
  ),
};

const DEFAULT_REQUIREMENT_ICON = REQUIREMENT_ICONS.Network;

export default function PlatformDetailPage({ cardId }) {
  const card = getDownloadCard(cardId);

  if (!card) {
    notFound();
  }

  const otherCard = getDownloadCards().find((entry) => entry.id !== card.id);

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

      <section aria-labelledby="app-title" className={`${styles.banner} gradus-reveal`}>
        <div aria-hidden="true" className={styles.bannerGlow} />

        <div className={styles.bannerInfo}>
          <span
            className={`${styles.appIcon} ${
              card.screenshotOrientation === "portrait" ? styles.appIconPortrait : styles.appIconLandscape
            }`}
          >
            <Image alt={card.logoAlt} className={styles.appIconImage} fill priority sizes="160px" src={card.logoSrc} />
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
        </div>

        <div
          aria-hidden="true"
          className={`${styles.bannerPreview} ${
            card.screenshotOrientation === "portrait" ? styles.bannerPreviewPortrait : styles.bannerPreviewLandscape
          }`}
        >
          <Image alt={card.bannerPreview.alt} fill priority sizes="320px" src={card.bannerPreview.src} />
        </div>
      </section>

      <section aria-label="Screenshots" className={`${styles.screenshotSection} gradus-reveal`}>
        <h2>Screenshots</h2>
        <ScreenshotGallery orientation={card.screenshotOrientation} screenshots={card.screenshots} />
      </section>

      <section className={`${styles.detailGrid} gradus-reveal`}>
        <div className={styles.aboutColumn}>
          <h2>About this app</h2>
          <p>{card.description}</p>

          <h3>What you can do</h3>
          <ul className={`${styles.featureList} gradus-stagger`} style={{ "--gradus-stagger-step": "70ms" }}>
            {card.features.map((feature) => (
              <li key={feature}>
                <CheckIcon />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          {card.available ? (
            <a className={styles.secondaryInstall} href={card.actionHref}>
              {card.actionLabel}
            </a>
          ) : null}
        </div>

        <aside className={styles.requirementsCard}>
          <h3>Requirements</h3>
          <p className={styles.requirementsHint}>What your device needs to run {card.title}.</p>
          <ul>
            {card.requirements.map((requirement) => {
              const RequirementIcon = REQUIREMENT_ICONS[requirement.label] ?? DEFAULT_REQUIREMENT_ICON;
              return (
                <li key={requirement.label}>
                  <RequirementIcon className={styles.requirementIcon} />
                  <div>
                    <strong>{requirement.label}</strong>
                    <span>{requirement.detail}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      </section>

      {otherCard ? (
        <section className={`${styles.crossLink} gradus-reveal`}>
          <p>Looking for {otherCard.title}?</p>
          <Link href={`/downloads/${otherCard.id}`}>
            View {otherCard.platformLabel.split(" · ")[0]} listing →
          </Link>
        </section>
      ) : null}
    </main>
  );
}
