"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import SuperAdminHeader from "./SuperAdminHeader";
import SuperAdminSidebar from "./SuperAdminSidebar";
import {
  SUPER_ADMIN_HOME,
  SUPER_ADMIN_NAVIGATION,
  getActiveSuperAdminTrail,
} from "../../config/navigation";
import styles from "./SuperAdminShell.module.css";

function HomeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" width="13" height="13">
      <path d="M3 9.5L10 3l7 6.5" />
      <path d="M5 8.5v8h3.5v-4h3v4H15v-8" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" width="11" height="11">
      <path d="M6 3l5 5-5 5" />
    </svg>
  );
}

export default function SuperAdminShell({ children, adminEmail, isOwner, hideAccountManagementNav }) {
  const pathname = usePathname() ?? "";

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const activeTrail = getActiveSuperAdminTrail(pathname);

  // Display-only — the pages themselves stay fully reachable by direct URL;
  // this just removes the entry point while the team's focus is scheduling,
  // not teacher/student accounts (which really belong to the separate
  // Desktop/Mobile apps). Shared for every admin, toggled from Settings >
  // System Info (lib/navigationSettings.js), not a personal preference.
  const navigation = hideAccountManagementNav
    ? SUPER_ADMIN_NAVIGATION.filter((item) => item.key !== "user-role-management")
    : SUPER_ADMIN_NAVIGATION;

  useEffect(() => {
    if (!isSidebarOpen) return undefined;

    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = priorOverflow;
    };
  }, [isSidebarOpen]);

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Full reload below still clears the active UI session.
    }

    // Full page reload so reCAPTCHA on the login page initialises cleanly.
    // router.replace + router.refresh keeps window.grecaptcha in a stale state
    // that causes the widget to silently fail to render without a manual refresh.
    window.location.replace("/login");
  }

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#super-admin-main-content">
        Skip to content
      </a>

      <SuperAdminHeader
        adminEmail={adminEmail}
        isOwner={isOwner}
        isLoggingOut={isLoggingOut}
        onLogout={handleLogout}
        onOpenSidebar={() => setIsSidebarOpen(true)}
      />

      <div className={styles.frame}>
        <SuperAdminSidebar
          isLoggingOut={isLoggingOut}
          isOpen={isSidebarOpen}
          isOwner={isOwner}
          navigation={navigation}
          onClose={() => setIsSidebarOpen(false)}
          onLogout={handleLogout}
          pathname={pathname}
        />

        <main className={styles.content} id="super-admin-main-content">

          {/* ── Breadcrumb bar ── */}
          <nav className={styles.pageBar} aria-label="Breadcrumb">
            <ol className={styles.breadcrumb}>
              <li className={styles.breadcrumbItem}>
                <Link href={SUPER_ADMIN_HOME} className={styles.breadcrumbHome}>
                  <HomeIcon />
                  <span>Home</span>
                </Link>
              </li>

              {activeTrail.section !== activeTrail.current ? (
                <>
                  <li className={styles.breadcrumbSep} aria-hidden="true">
                    <ChevronRight />
                  </li>
                  <li className={styles.breadcrumbItem}>
                    <Link href={activeTrail.sectionHref} className={styles.breadcrumbLink}>
                      {activeTrail.section}
                    </Link>
                  </li>
                  <li className={styles.breadcrumbSep} aria-hidden="true">
                    <ChevronRight />
                  </li>
                  <li className={styles.breadcrumbItem}>
                    <span className={styles.breadcrumbCurrent}>{activeTrail.current}</span>
                  </li>
                </>
              ) : (
                <>
                  <li className={styles.breadcrumbSep} aria-hidden="true">
                    <ChevronRight />
                  </li>
                  <li className={styles.breadcrumbItem}>
                    <span className={styles.breadcrumbCurrent}>{activeTrail.current}</span>
                  </li>
                </>
              )}
            </ol>
          </nav>

          <div className={styles.pageSurface}>{children}</div>
        </main>
      </div>
    </div>
  );
}
