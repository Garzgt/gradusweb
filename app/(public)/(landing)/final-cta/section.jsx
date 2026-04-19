import styles from "./section.module.css";
import { getFinalCtaContent } from "./services/finalCtaService";

function getActionClass(variant) {
  if (variant === "primary") {
    return styles.actionPrimary;
  }

  if (variant === "secondary") {
    return styles.actionSecondary;
  }

  return styles.actionOutline;
}

export default function FinalCtaSection() {
  const content = getFinalCtaContent();

  return (
    <section aria-labelledby="final-cta-title" className={styles.section}>
      <div className={`${styles.container} gradus-reveal-zoom`}>
        <span aria-hidden="true" className={styles.orbA} />
        <span aria-hidden="true" className={styles.orbB} />
        <h2 id="final-cta-title">{content.headline}</h2>
        <p>{content.supportingText}</p>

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
      </div>
    </section>
  );
}

