import Image from "next/image";
import styles from "./section.module.css";
import { getTestimonialContent } from "./services/testimonialService";

function MemberMedia({ member }) {
  if (member.imageSrc) {
    return (
      <Image
        alt={member.imageAlt}
        className={styles.memberImage}
        fill
        loading={member.imageSrc === "/images/team/Ejsziekiel-Salonga.jpg" ? "eager" : "lazy"}
        sizes="(max-width: 980px) 92vw, 22vw"
        src={member.imageSrc}
      />
    );
  }

  return (
    <div aria-hidden="true" className={styles.memberFallback}>
      <span>{member.initials}</span>
      <small>Formal portrait placeholder</small>
    </div>
  );
}

export default function TestimonialsSection() {
  const content = getTestimonialContent();

  return (
    <section aria-labelledby="team-section-title" className={styles.section} id="team">
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>{content.kicker}</p>
          <h2 id="team-section-title">{content.heading}</h2>
          <p className={styles.subtitle}>{content.subtitle}</p>
        </header>

        <div className={`${styles.teamGrid} gradus-stagger-photo`} style={{ "--gradus-stagger-step": "90ms" }}>
          {content.teamMembers.map((member, index) => (
            <article
              className={styles.memberCard}
              data-adviser={member.isAdviser ? "true" : "false"}
              data-desktop-slot={member.desktopSlot ?? ""}
              data-mobile-slot={member.mobileSlot ?? ""}
              key={member.id}
              style={{ "--gradus-index": index }}
            >
              <div className={styles.memberMedia}>
                <MemberMedia member={member} />
              </div>

              <div className={styles.memberBody}>
                <h3>{member.name}</h3>
                <div className={styles.memberTags}>
                  <span className={styles.memberUnit}>{member.unit}</span>
                  <span className={styles.memberRole}>{member.role}</span>
                </div>
                <p>{member.responsibility}</p>
              </div>
            </article>
          ))}
        </div>

        <p className={styles.complianceNote}>{content.complianceNote}</p>
      </div>
    </section>
  );
}

