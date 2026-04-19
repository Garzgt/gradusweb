import styles from "./section.module.css";
import { getRoleProfiles } from "./services/roleExperienceService";

export default function RoleExperienceSection() {
  const roles = getRoleProfiles();

  return (
    <section aria-labelledby="role-experience-title" className={styles.section} id="roles">
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Role-Based Experience</p>
          <h2 id="role-experience-title">Every user gets clear access boundaries and workflow ownership.</h2>
        </header>

        <div className={`${styles.grid} gradus-stagger-pop`} style={{ "--gradus-stagger-step": "90ms" }}>
          {roles.map((role, index) => (
            <article className={styles.card} key={role.id} style={{ "--gradus-index": index }}>
              <h3>{role.title}</h3>

              <div className={styles.column}>
                <h4>Can do</h4>
                <ul>
                  {role.canDo.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className={`${styles.column} ${styles.columnMuted}`}>
                <h4>Cannot do</h4>
                <ul>
                  {role.cannotDo.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <p className={styles.flow}>{role.dailyFlow}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

