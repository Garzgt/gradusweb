import styles from "./ComingSoon.module.css";

function LayersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" width="30" height="30">
      <path d="M12 2 2 7l10 5 10-5-10-5z" />
      <path d="M2 12l10 5 10-5" />
      <path d="M2 17l10 5 10-5" />
    </svg>
  );
}

export default function ComingSoon({ title, description }) {
  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <div className={styles.iconWrap}>
          <LayersIcon />
        </div>
        <span className={styles.badge}>Under Development</span>
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
        <p className={styles.note}>
          This module is currently being built and will be available soon.
        </p>
      </div>
    </div>
  );
}
