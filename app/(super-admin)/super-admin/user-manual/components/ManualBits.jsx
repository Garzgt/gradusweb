import Link from "next/link";
import styles from "../page.module.css";
import { MANUAL_SECTIONS } from "../manualSections";

export function ArticleHero({ kicker, title, lede }) {
  return (
    <div className={styles.articleHero}>
      <p className={styles.articleKicker}>{kicker}</p>
      <h1 className={styles.articleTitle}>{title}</h1>
      <p className={styles.articleLede}>{lede}</p>
    </div>
  );
}

export function Step({ n, children }) {
  return (
    <div className={styles.step}>
      <span className={styles.stepNumber}>{n}</span>
      <div className={styles.stepBody}>{children}</div>
    </div>
  );
}

export function StepList({ children }) {
  return <div className={styles.stepList}>{children}</div>;
}

const CALLOUT_CLASS = {
  tip: "calloutTip",
  warning: "calloutWarning",
  danger: "calloutDanger",
};

function LightbulbIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18h6M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z" />
    </svg>
  );
}

function AlertTriangleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function AlertCircleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

const CALLOUT_ICON = {
  tip: <LightbulbIcon />,
  warning: <AlertTriangleIcon />,
  danger: <AlertCircleIcon />,
};

export function Callout({ type = "tip", children }) {
  return (
    <div className={`${styles.callout} ${styles[CALLOUT_CLASS[type]]}`}>
      <span className={styles.calloutIcon}>{CALLOUT_ICON[type]}</span>
      <div>{children}</div>
    </div>
  );
}

export function SubDivider({ label }) {
  return (
    <div className={styles.subDivider}>
      <span className={styles.subDividerBadge}>{label}</span>
    </div>
  );
}

// currentHref must match one of manualSections.js's own href strings
// exactly — same list UserManualShell.jsx's TOC renders, so Previous/Next
// can never disagree with the sidebar about section order.
export function Pager({ currentHref }) {
  const idx = MANUAL_SECTIONS.findIndex((s) => s.href === currentHref);
  const prev = idx > 0 ? MANUAL_SECTIONS[idx - 1] : null;
  const next = idx >= 0 && idx < MANUAL_SECTIONS.length - 1 ? MANUAL_SECTIONS[idx + 1] : null;

  return (
    <div className={styles.pagerRow}>
      {prev ? (
        <Link href={prev.href} className={styles.pagerLink}>
          <span className={styles.pagerLabel}>&larr; Previous</span>
          <span className={styles.pagerTitle}>{prev.label}</span>
        </Link>
      ) : <span />}
      {next && (
        <Link href={next.href} className={`${styles.pagerLink} ${styles.pagerLinkNext}`}>
          <span className={styles.pagerLabel}>Next &rarr;</span>
          <span className={styles.pagerTitle}>{next.label}</span>
        </Link>
      )}
    </div>
  );
}
