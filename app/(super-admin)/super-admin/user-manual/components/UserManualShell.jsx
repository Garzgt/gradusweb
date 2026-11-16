"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MANUAL_SECTIONS } from "../manualSections";
import styles from "../page.module.css";

function DownloadIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

// key={pathname} on the content pane below is the whole animation
// mechanism — a fresh DOM node on every section change naturally restarts
// contentPane's CSS animation, no JS animation library or scroll-observer
// needed for a plain route-change transition.
export default function UserManualShell({ children }) {
  const pathname = usePathname();

  return (
    <div className={styles.shell}>
      <nav className={styles.toc} aria-label="User manual sections">
        <div className={styles.tocHead}>
          <span className={styles.tocHeading}>Manual</span>
          <Link href="/super-admin/user-manual/print" className={styles.tocDownloadBtn}>
            <DownloadIcon /> PDF
          </Link>
        </div>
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
