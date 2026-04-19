import Image from "next/image";
import styles from "./section.module.css";
import { getTestimonialContent } from "./services/testimonialService";

export default function TestimonialsSection() {
  const content = getTestimonialContent();

  return (
    <section aria-labelledby="team-section-title" className={styles.section} id="team">
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Team And Campus Outcomes</p>
          <h2 id="team-section-title">Built with accountable delivery and measurable academic impact.</h2>
        </header>

        <div className={styles.layout}>
          <article className={`${styles.teamPanel} gradus-reveal-left`}>
            <h3>Developer Team Showcase</h3>
            <div className={`${styles.teamCards} gradus-stagger`} style={{ "--gradus-stagger-step": "90ms" }}>
              {content.teamCards.map((card, index) => (
                <div className={styles.teamCard} key={card.id} style={{ "--gradus-index": index }}>
                  <div className={styles.teamMedia}>
                    <Image alt={card.imageAlt} fill sizes="(max-width: 980px) 92vw, 22vw" src={card.imageSrc} />
                  </div>
                  <strong>{card.title}</strong>
                  <p>{card.status}</p>
                </div>
              ))}
            </div>
          </article>

          <article className={`${styles.outcomePanel} gradus-reveal-right`}>
            <h3>Operational Outcomes</h3>
            <div className={styles.outcomeVisual}>
              <Image
                alt="Campus and product workflow visual"
                fill
                sizes="(max-width: 980px) 92vw, 34vw"
                src="/images/landing-hero.jpg"
              />
            </div>
            <div className={styles.outcomeGrid}>
              {content.outcomeStats.map((stat) => (
                <div className={styles.outcomeCard} key={stat.id}>
                  <strong>{stat.metric}</strong>
                  <p>{stat.label}</p>
                </div>
              ))}
            </div>
          </article>
        </div>

        <p className={styles.complianceNote}>{content.complianceNote}</p>
      </div>
    </section>
  );
}

