"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { isNavItemActive, isPathActive } from "../../config/navigation";
import styles from "./SuperAdminSidebar.module.css";

function NavIcon({ icon }) {
  switch (icon) {
    case "dashboard":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 13h7v7H4z" />
          <path d="M13 4h7v11h-7z" />
          <path d="M4 4h7v7H4z" />
          <path d="M13 17h7v3h-7z" />
        </svg>
      );
    case "calendar":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      );
    case "curriculum":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 0 4 23v-17.5Z" />
          <path d="M8 7h8M8 11h8M8 15h5" />
        </svg>
      );
    case "sections":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="4" width="8" height="7" rx="1.2" />
          <rect x="13" y="4" width="8" height="7" rx="1.2" />
          <rect x="3" y="13" width="8" height="7" rx="1.2" />
          <rect x="13" y="13" width="8" height="7" rx="1.2" />
        </svg>
      );
    case "teachers":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="8" cy="8" r="3" />
          <circle cx="16.5" cy="9" r="2.5" />
          <path d="M3 19a5 5 0 0 1 10 0" />
          <path d="M13 19a3.5 3.5 0 0 1 7 0" />
        </svg>
      );
    case "venues":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 21h18M5 21V9l7-4 7 4v12" />
          <path d="M9 13h2M13 13h2M9 17h2M13 17h2" />
        </svg>
      );
    case "scheduling":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 4v4M16 4v4M8 14h3M13 14h3" />
        </svg>
      );
    case "enrollment":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 6h16M4 12h10M4 18h7" />
          <circle cx="18" cy="17" r="3" />
          <path d="m20.2 19.2 2.2 2.2" />
        </svg>
      );
    case "grades":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 20V8M10 20V4M16 20v-7M22 20v-5" />
        </svg>
      );
    case "reports":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M6 3h9l4 4v14H6z" />
          <path d="M15 3v5h4M9 13h6M9 17h6" />
        </svg>
      );
    case "audit":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3 4 7v6c0 5 3.5 7.8 8 8 4.5-.2 8-3 8-8V7z" />
          <path d="m9.2 12.3 1.9 1.9 3.8-3.8" />
        </svg>
      );
    case "users":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <circle cx="18" cy="9" r="2" />
          <path d="M15.2 20a4.8 4.8 0 0 1 5.8-3.8" />
        </svg>
      );
    case "manual":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 6.5c-1.6-1.2-3.8-1.8-6-1.8v13.6c2.2 0 4.4.6 6 1.8 1.6-1.2 3.8-1.8 6-1.8V4.7c-2.2 0-4.4.6-6 1.8Z" />
          <path d="M12 6.5v13.6" />
        </svg>
      );
    case "settings":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.8 1.8 0 0 0 .4 2l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.8 1.8 0 0 0-2-.4 1.8 1.8 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.1a1.8 1.8 0 0 0-1-1.6 1.8 1.8 0 0 0-2 .4l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1.8 1.8 0 0 0 .4-2 1.8 1.8 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.1a1.8 1.8 0 0 0 1.6-1 1.8 1.8 0 0 0-.4-2l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1.8 1.8 0 0 0 2 .4h.1a1.8 1.8 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.1a1.8 1.8 0 0 0 1 1.6h.1a1.8 1.8 0 0 0 2-.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.8 1.8 0 0 0-.4 2v.1a1.8 1.8 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.1a1.8 1.8 0 0 0-1.6 1Z" />
        </svg>
      );
    case "profile":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="4" y="4" width="16" height="16" rx="3" />
        </svg>
      );
  }
}

function SignOutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="15" height="15">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export default function SuperAdminSidebar({
  isLoggingOut,
  isOpen,
  isOwner,
  navigation,
  onClose,
  onLogout,
  pathname,
}) {
  const activeGroupKey = useMemo(() => {
    for (const item of navigation) {
      if (item.children?.length && isNavItemActive(pathname, item)) {
        return item.key;
      }
    }
    return null;
  }, [navigation, pathname]);

  const [manualGroupState, setManualGroupState] = useState({ pathname: "", key: null });

  function toggleGroup(key) {
    setManualGroupState((currentState) => {
      const activeOrOpenKey =
        currentState.pathname === pathname ? currentState.key : activeGroupKey;
      return {
        pathname,
        key: activeOrOpenKey === key ? null : key,
      };
    });
  }

  function clearManualGroupSelection() {
    setManualGroupState({ pathname: "", key: null });
  }

  function handlePrimaryItemClick(event, item) {
    const hasChildren = Array.isArray(item.children) && item.children.length > 0;
    if (hasChildren) {
      event.preventDefault();
      toggleGroup(item.key);
      return;
    }
    clearManualGroupSelection();
    onClose();
  }

  function handleChildItemClick() {
    clearManualGroupSelection();
    onClose();
  }

  const effectiveOpenGroupKey =
    manualGroupState.pathname === pathname ? manualGroupState.key : activeGroupKey;

  return (
    <>
      <button
        aria-label="Close navigation menu"
        className={`${styles.overlay} ${isOpen ? styles.overlayVisible : ""}`}
        onClick={onClose}
        type="button"
      />

      <aside
        className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}
        aria-label="Super admin navigation"
      >
        {/* Mobile-only header — shows branding + close button when sidebar overlays */}
        <div className={styles.mobileHeader}>
          <div className={styles.mobileHeaderLeading}>
            <span className={styles.mobileBadge} aria-hidden="true">SA</span>
            <span className={styles.mobileHeaderTitle}>{isOwner ? "Super Admin" : "Admin"}</span>
          </div>
          <button
            aria-label="Close navigation menu"
            className={styles.mobileHeaderClose}
            onClick={onClose}
            type="button"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Main navigation">
          {navigation.map((item) => {
            const hasChildren = Array.isArray(item.children) && item.children.length > 0;
            const isActive = isNavItemActive(pathname, item);
            const isExpanded = hasChildren && effectiveOpenGroupKey === item.key;

            // When any group is open, suppress the leaf-item active background so
            // only ONE item (the open group) ever shows the full blue highlight.
            const anyGroupExpanded = effectiveOpenGroupKey !== null;
            const isRowActive = hasChildren ? isExpanded : (isActive && !anyGroupExpanded);

            // Parent is collapsed but one of its children is the current page —
            // shows a subtle accent without a full active background.
            const isCollapsedActiveParent = hasChildren && isActive && !isExpanded;

            return (
              <div className={styles.group} key={item.key}>
                <div
                  className={[
                    styles.itemRow,
                    isRowActive ? styles.itemRowActive : "",
                    isCollapsedActiveParent ? styles.itemRowCollapsedActive : "",
                  ].join(" ")}
                >
                  <Link
                    className={`${styles.primaryLink} ${isRowActive || isCollapsedActiveParent ? styles.primaryLinkActive : ""}`}
                    href={item.href}
                    onClick={(event) => handlePrimaryItemClick(event, item)}
                    aria-expanded={hasChildren ? isExpanded : undefined}
                    aria-current={!hasChildren && isActive ? "page" : undefined}
                  >
                    <span className={styles.iconWrap}>
                      <NavIcon icon={item.icon} />
                    </span>
                    <span className={styles.linkLabel}>{item.label}</span>
                  </Link>

                  {hasChildren ? (
                    <button
                      aria-expanded={isExpanded}
                      aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.label}`}
                      className={[
                        styles.expandButton,
                        isRowActive || isCollapsedActiveParent ? styles.expandButtonActive : "",
                      ].join(" ")}
                      onClick={() => toggleGroup(item.key)}
                      type="button"
                    >
                      <span
                        className={`${styles.chevron} ${isExpanded ? styles.chevronExpanded : ""}`}
                      />
                    </button>
                  ) : null}
                </div>

                {hasChildren && isExpanded ? (
                  <ul className={styles.subList} role="list">
                    {item.children.map((child) => {
                      const childActive = isPathActive(pathname, child.matchHref ?? child.href);
                      return (
                        <li key={child.key}>
                          <Link
                            className={`${styles.subLink} ${childActive ? styles.subLinkActive : ""}`}
                            href={child.href}
                            onClick={handleChildItemClick}
                            aria-current={childActive ? "page" : undefined}
                          >
                            <span className={styles.subDot} aria-hidden="true" />
                            {child.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className={styles.footer}>
          <button
            className={styles.logoutButton}
            disabled={isLoggingOut}
            onClick={onLogout}
            type="button"
          >
            <SignOutIcon />
            <span>{isLoggingOut ? "Signing out…" : "Sign Out"}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
