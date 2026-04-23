"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import SuperAdminHeader from "./SuperAdminHeader";
import SuperAdminSidebar from "./SuperAdminSidebar";
import {
  SUPER_ADMIN_HOME,
  SUPER_ADMIN_NAVIGATION,
  getActiveSuperAdminTrail,
} from "../../config/navigation";
import styles from "./SuperAdminShell.module.css";

export default function SuperAdminShell({ children, adminEmail }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const activeTrail = getActiveSuperAdminTrail(pathname);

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
      // Route transition below still clears the active UI session.
    }

    router.replace("/login");
    router.refresh();
    setIsLoggingOut(false);
  }

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#super-admin-main-content">
        Skip to content
      </a>

      <SuperAdminHeader
        adminEmail={adminEmail}
        isLoggingOut={isLoggingOut}
        onLogout={handleLogout}
        onOpenSidebar={() => setIsSidebarOpen(true)}
      />

      <div className={styles.frame}>
        <SuperAdminSidebar
          isLoggingOut={isLoggingOut}
          isOpen={isSidebarOpen}
          navigation={SUPER_ADMIN_NAVIGATION}
          onClose={() => setIsSidebarOpen(false)}
          onLogout={handleLogout}
          pathname={pathname}
        />

        <main className={styles.content} id="super-admin-main-content">
          <div className={styles.pageBar}>
            <ul className={styles.pageBreadcrumb}>
              <li>
                <Link href={SUPER_ADMIN_HOME}>Home</Link>
              </li>
              <li className={styles.breadcrumbSeparator} aria-hidden="true">
                &gt;
              </li>

              {activeTrail.section !== activeTrail.current ? (
                <>
                  <li>
                    <Link href={activeTrail.sectionHref}>{activeTrail.section}</Link>
                  </li>
                  <li className={styles.breadcrumbSeparator} aria-hidden="true">
                    &gt;
                  </li>
                  <li>
                    <span>{activeTrail.current}</span>
                  </li>
                </>
              ) : (
                <li>
                  <span>{activeTrail.current}</span>
                </li>
              )}
            </ul>
          </div>

          <div className={styles.pageSurface}>{children}</div>
        </main>
      </div>
    </div>
  );
}
