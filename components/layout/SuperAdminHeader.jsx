import Link from "next/link";
import { SUPER_ADMIN_HOME } from "../../config/navigation";
import styles from "./SuperAdminHeader.module.css";

function SignOutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="14" height="14">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  );
}

export default function SuperAdminHeader({
  adminEmail,
  isLoggingOut,
  onLogout,
  onOpenSidebar,
}) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>

        {/* ── Left: hamburger + brand ── */}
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/gradus-logo-new.png"
              alt="GRADUS"
              className={styles.logoImage}
            />
            <span className={styles.brandName}>Gradus</span>
            <span className={styles.brandDivider} aria-hidden="true" />
            <span className={styles.brandSub}>Super Admin</span>
          </Link>
        </div>

        {/* ── Right: user chip + sign out ── */}
        <div className={styles.actions}>
          {adminEmail ? (
            <div className={styles.userChip}>
              <UserIcon />
              <span className={styles.email}>{adminEmail}</span>
            </div>
          ) : null}

          <div className={styles.actionsSep} aria-hidden="true" />

          <button
            className={styles.signOutButton}
            disabled={isLoggingOut}
            onClick={onLogout}
            type="button"
          >
            {isLoggingOut ? (
              <span className={styles.signOutSpinner} aria-hidden="true" />
            ) : (
              <SignOutIcon />
            )}
            <span>{isLoggingOut ? "Signing out…" : "Sign Out"}</span>
          </button>
        </div>

      </div>
    </header>
  );
}
