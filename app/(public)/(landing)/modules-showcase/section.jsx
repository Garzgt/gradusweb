import styles from "./section.module.css";
import { getModuleShowcase } from "./services/moduleShowcaseService";

export default function ModulesShowcaseSection() {
  const modules = getModuleShowcase();

  return (
    <section aria-labelledby="module-showcase-title" className={styles.section}>
      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Core Modules</p>
          <h2 id="module-showcase-title">Explore the systems behind day-to-day academic operations.</h2>
        </header>

        <div className={`${styles.grid} gradus-stagger-flip`} style={{ "--gradus-stagger-step": "80ms" }}>
          {modules.map((module, index) => (
            <article className={styles.card} key={module.id} style={{ "--gradus-index": index }}>
              <div className={styles.iconTag}>{module.title.charAt(0)}</div>
              <h3>{module.title}</h3>
              <p>{module.summary}</p>
              <ul>
                {module.capabilities.map((capability) => (
                  <li key={capability}>{capability}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

