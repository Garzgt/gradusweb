import styles from "./section.module.css";
import { getFaqItems } from "./services/faqService";

export default function FaqSection() {
  const items = getFaqItems();

  return (
    <section aria-labelledby="faq-title" className={styles.section} id="faq">
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Frequently Asked Questions</p>
          <h2 id="faq-title">Quick answers for platform access, policy, and support.</h2>
        </header>

        <div className={`${styles.accordion} gradus-stagger`} style={{ "--gradus-stagger-step": "60ms" }}>
          {items.map((item, index) => (
            <details key={item.id} name="landing-faq" open={index === 0} style={{ "--gradus-index": index }}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

