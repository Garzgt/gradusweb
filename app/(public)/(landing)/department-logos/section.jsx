import Image from "next/image";
import styles from "./section.module.css";
import { getDepartmentLogos } from "./services/departmentLogosService";

export default async function DepartmentLogosSection() {
  const logos = await getDepartmentLogos();

  return (
    <section aria-labelledby="departments-title" className={styles.section} id="departments">
      <div aria-hidden="true" className={styles.motionBackdrop}>
        <span className={styles.bg} />
        <span className={`${styles.bg} ${styles.bg2}`} />
        <span className={`${styles.bg} ${styles.bg3}`} />
      </div>

      <div className={styles.container}>
        <header className={`${styles.heading} gradus-reveal`}>
          <p className={styles.kicker}>Campus Departments</p>
          <h2 id="departments-title">Departments currently represented in the campus ecosystem.</h2>
          <p>Each logo below represents a department workflow supported by GRADUS.</p>
        </header>

        {logos.length > 0 ? (
          <>
            <div className={styles.metaRow}>
              <span>{logos.length} departments listed</span>
              <small>Updates automatically when new logo files are added.</small>
            </div>

            <ul className={`${styles.logoGrid} gradus-stagger-bounce`} style={{ "--gradus-stagger-step": "60ms" }}>
              {logos.map((logo, index) => (
                <li className={styles.logoCard} key={logo.id} style={{ "--gradus-index": index }}>
                  <div className={styles.logoMedia}>
                    <Image
                      alt={`${logo.name} department logo`}
                      className={styles.logoImage}
                      fill
                      sizes="(max-width: 767px) 42vw, (max-width: 1023px) 24vw, 12vw"
                      src={logo.src}
                    />
                  </div>
                  <p>{logo.name}</p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className={styles.emptyState}>
            <p>No department logos yet.</p>
            <small>Add image files to public/images/departments to render them here automatically.</small>
          </div>
        )}

        <div className={styles.rankingsCtaRow}>
          {/* Opens in its own tab so the landing page stays put behind it.
              `rel` is not optional alongside target="_blank": without noopener
              the new tab gets a window.opener handle back to this one. */}
          <a
            aria-label="View Rankings (opens in a new tab)"
            className={styles.rankingsButton}
            href="/achievers"
            rel="noopener noreferrer"
            target="_blank"
          >
            View Rankings
          </a>
        </div>
      </div>
    </section>
  );
}
