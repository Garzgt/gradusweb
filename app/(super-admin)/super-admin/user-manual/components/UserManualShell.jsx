"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MANUAL_SECTIONS } from "../manualSections";
import styles from "../page.module.css";

// key={pathname} on the content pane below is the whole animation
// mechanism — a fresh DOM node on every section change naturally restarts
// contentPane's CSS animation, no JS animation library or scroll-observer
// needed for a plain route-change transition.
export default function UserManualShell({ children }) {
  const pathname = usePathname();

  return (
    <div className={styles.shell}>
      <nav className={styles.toc} aria-label="User manual sections">
        <span className={styles.tocHeading}>Manual</span>
        {MANUAL_SECTIONS.map((section) => {
          const isActive = pathname === section.href;
          return (
            <Link
              key={section.href}
              href={section.href}
              className={`${styles.tocLink} ${isActive ? styles.tocLinkActive : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              {section.number && <span className={styles.tocNumber}>{section.number}</span>}
              {section.label}
            </Link>
          );
        })}
      </nav>
      <div key={pathname} className={styles.contentPane}>
        {children}
      </div>
    </div>
  );
}
