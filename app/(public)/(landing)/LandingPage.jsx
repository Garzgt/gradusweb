import Image from "next/image";
import styles from "./page.module.css";
import HeroSection from "./hero/section";
import DepartmentLogosSection from "./department-logos/section";
import PlatformAccessSection from "./platform-access/section";
import WorkflowTimelineSection from "./workflow-timeline/section";
import ScrollProgressTop from "./components/ScrollProgressTop";
import CookieConsentBanner from "./components/CookieConsentBanner";
import ModulesShowcaseSection from "./modules-showcase/section";
import RoleExperienceSection from "./role-experience/section";
import TrustGovernanceSection from "./trust-governance/section";
import PublicAchieversSection from "./public-achievers/section";
import TestimonialsSection from "./testimonials/section";
import FaqSection from "./faq/section";
import FinalCtaSection from "./final-cta/section";

const navLinks = [
  { label: "Home", href: "#home" },
  { label: "Departments", href: "#departments" },
  { label: "Features", href: "#features" },
  { label: "Roles", href: "#roles" },
  { label: "Achievers", href: "#achievers" },
  { label: "Team", href: "#team" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
];

const primaryActions = [
  { label: "Open Web System", href: "/login", variant: "primary" },
  { label: "Desktop App", href: "/downloads#desktop", variant: "secondary" },
  { label: "Mobile App", href: "/downloads#mobile", variant: "outline" },
];

function ActionButtons({ compact = false }) {
  return (
    <div className={compact ? styles.actionsCompact : styles.actions}>
      {primaryActions.map((action) => (
        <a
          key={action.label}
          className={`${styles.actionButton} ${styles[`action${action.variant[0].toUpperCase()}${action.variant.slice(1)}`]}`}
          href={action.href}
        >
          {action.label}
        </a>
      ))}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <div aria-hidden="true" className={styles.entryPreloader} data-landing-preloader="true">
        <div className={styles.entryPreloaderScene}>
          <span className={`${styles.entryDoor} ${styles.entryDoorLeft}`}>
            <span className={`${styles.entryDoorHandle} ${styles.entryDoorHandleLeft}`} />
          </span>
          <span className={`${styles.entryDoor} ${styles.entryDoorRight}`}>
            <span className={`${styles.entryDoorHandle} ${styles.entryDoorHandleRight}`} />
          </span>
        </div>

        <div className={styles.entryPreloaderCenter}>
          <span className={styles.entryPreloaderLogoWrap}>
            <Image
              alt="GRADUS preloader logo"
              className={styles.entryPreloaderLogo}
              height={62}
              loading="eager"
              src="/images/gradus-logo-new.png"
              width={62}
            />
          </span>
          <p>Opening GRADUS Campus Portal</p>
          <span className={styles.entryLoadingTrack}>
            <span className={styles.entryLoadingFill} />
          </span>
          <span className={styles.entryLoadingDots}>
            <span />
            <span />
            <span />
          </span>
        </div>
      </div>

      <ScrollProgressTop
        fillClassName={styles.scrollProgressFill}
        trackClassName={styles.scrollProgressTrack}
      />

      <a className={styles.skipLink} href="#home">
        Skip to main content
      </a>

      <header className={styles.header} data-landing-header="true">
        <div className={styles.headerShell}>
          <a className={styles.brand} href="#home">
            <span aria-hidden="true" className={styles.brandMark}>
              <Image
                alt="GRADUS logo"
                className={styles.brandMarkImage}
                height={42}
                loading="eager"
                src="/images/gradus-logo-new.png"
                width={42}
              />
            </span>
            <span className={styles.brandText}>
              <strong>GRADUS</strong>
              <small>Academic Platform</small>
            </span>
            <span className={styles.brandSeal}>
              <Image alt="PSU seal" height={42} src="/images/psu-logo.png" width={42} />
            </span>
          </a>

          <nav aria-label="Primary" className={styles.navDesktop}>
            {navLinks.map((link) => (
              <a key={link.label} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className={styles.headerActionsDesktop}>
            <ActionButtons compact />
          </div>

          <details className={styles.mobileMenu}>
            <summary aria-label="Toggle menu" className={styles.mobileMenuButton}>
              Menu
            </summary>
            <div className={styles.mobileMenuPanel}>
              <nav aria-label="Mobile primary">
                {navLinks.map((link) => (
                  <a key={link.label} href={link.href}>
                    {link.label}
                  </a>
                ))}
              </nav>
              <ActionButtons compact />
            </div>
          </details>
        </div>
      </header>

      <CookieConsentBanner />

      <main className={styles.main}>
        <HeroSection />
        <DepartmentLogosSection />
        <PlatformAccessSection />
        <WorkflowTimelineSection />
        <ModulesShowcaseSection />
        <RoleExperienceSection />
        <TrustGovernanceSection />
        <PublicAchieversSection />
        <TestimonialsSection />
        <FaqSection />
        <FinalCtaSection />
      </main>

      <div className={styles.mobileQuickActions}>
        {primaryActions.map((action) => (
          <a key={action.label} href={action.href}>
            {action.label}
          </a>
        ))}
      </div>

      <footer className={styles.footer} id="contact">
        <div aria-label="Institutional partners" className={styles.footerBrandRow}>
          <span className={styles.footerLogoBadge}>
            <Image
              alt="GRADUS logo"
              className={styles.footerLogoImage}
              height={64}
              src="/images/gradus-logo-new.png"
              width={64}
            />
          </span>
          <span className={styles.footerLogoBadge}>
            <Image
              alt="Pampanga State University seal"
              className={styles.footerLogoImage}
              height={64}
              src="/images/psu-logo.png"
              width={64}
            />
          </span>
          <span className={styles.footerLogoBadge}>
            <Image
              alt="Bagong Pilipinas logo"
              className={styles.footerLogoImage}
              height={64}
              src="/images/bagongpilipinas-logo.png"
              width={64}
            />
          </span>
        </div>

        <div className={styles.footerGrid}>
          <section className={styles.footerCard}>
            <h2>GRADUS</h2>
            <p>
              Unified academic workflow for schedule governance, enrollment, grade integrity,
              and public recognition.
            </p>
            <p className={styles.domain}>gradus.college</p>
          </section>

          <section className={styles.footerCard}>
            <h3>Quick Links</h3>
            <ul>
              <li>
                <a href="#features">Features</a>
              </li>
              <li>
                <a href="#departments">Departments</a>
              </li>
              <li>
                <a href="#roles">Roles</a>
              </li>
              <li>
                <a href="#team">Team</a>
              </li>
              <li>
                <a href="#achievers">Achievers</a>
              </li>
            </ul>
          </section>

          <section className={styles.footerCard}>
            <h3>Support</h3>
            <ul>
              <li>
                <a href="mailto:support@gradus.college">support@gradus.college</a>
              </li>
              <li>
                <a href="/legal/privacy">Privacy Policy</a>
              </li>
              <li>
                <a href="/legal/terms">Terms and Recognition Criteria</a>
              </li>
            </ul>
          </section>
        </div>

        <div className={styles.footerBottom}>
          <p className={styles.copyright}>
            2026 GRADUS. Institutional workflows are published under approved policy and governance.
          </p>
        </div>
      </footer>
    </div>
  );
}
