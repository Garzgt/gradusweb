import Link from "next/link";
import { SUPER_ADMIN_HOME } from "../../config/navigation";
import styles from "./SuperAdminHeader.module.css";

export default function SuperAdminHeader({
  adminEmail,
  isLoggingOut,
  onLogout,
  onOpenSidebar,
}) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.leading}>
          <button
            aria-label="Open navigation menu"
            className={styles.menuButton}
            onClick={onOpenSidebar}
            type="button"
          >
            <span className={styles.menuIcon}>
              <span />
              <span />
              <span />
            </span>
          </button>

          <Link className={styles.brand} href={SUPER_ADMIN_HOME}>
            <span className={styles.brandBadge} aria-hidden="true">
              SA
            </span>

            <span className={styles.brandText}>
              <strong>GRADUS Super Admin</strong>
              <small>Governance Console</small>
            </span>
          </Link>
        </div>

        <div className={styles.actions}>
          {adminEmail ? <span className={styles.identity}>{adminEmail}</span> : null}

          <button
            className={styles.logoutButton}
            disabled={isLoggingOut}
            onClick={onLogout}
            type="button"
          >
            {isLoggingOut ? "Signing out..." : "Logout"}
          </button>
        </div>
      </div>
    </header>
  );
}
