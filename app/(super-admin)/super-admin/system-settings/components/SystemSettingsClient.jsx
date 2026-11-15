"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ProfileForm from "./ProfileForm";
import IntegrationSettingsForm from "./IntegrationSettingsForm";
import UsersPanel from "./UsersPanel";
import styles from "../page.module.css";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

const BASE_NAV = [
  { id: "overview",      label: "Overview",      icon: <GridIcon /> },
  { id: "about",         label: "System Info",   icon: <InfoIcon /> },
  { id: "profile",       label: "Profile",       icon: <UserCircleIcon /> },
];

export default function SystemSettingsClient({ stats, user, isOwner, fullName, hideAccountManagementNav }) {
  const router = useRouter();
  const [active, setActive] = useState("overview");
  const [toast, setToast] = useState(null);

  // Non-owners never see this tab exists — the admins API route re-checks
  // ownership itself regardless, this is purely what's rendered.
  const NAV = isOwner
    ? [...BASE_NAV, { id: "users", label: "Users", icon: <UsersIcon /> }]
    : BASE_NAV;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  function showToast(msg, type = "success") {
    setToast({ msg, type });
  }

  const { activeTerm } = stats;
  const termLabel = activeTerm
    ? `${activeTerm.school_year} — ${activeTerm.is_summer ? "Summer Term" : (SEMESTER_LABEL[activeTerm.semester] ?? "")}`
    : null;

  return (
    <>
      {/* ── Hero ── */}
      <section className={styles.hero}>
        <div className={styles.heroLeft}>
          <span className={styles.heroIconWrap}><SettingsIcon /></span>
          <div>
            <p className={styles.heroLabel}>Administration</p>
            <h1 className={styles.heroTitle}>System Settings</h1>
            <p className={styles.heroSub}>
              Configure scheduling policies, notifications, and system preferences.
            </p>
          </div>
        </div>
        <div className={styles.heroRight}>
          {termLabel ? (
            <span className={`${styles.heroBadge} ${styles.heroBadgeActive}`}>
              <span className={styles.heroBadgeDot} />
              {termLabel}
            </span>
          ) : (
            <span className={`${styles.heroBadge} ${styles.heroBadgeNone}`}>
              No active term
            </span>
          )}
        </div>
      </section>

      {/* ── Layout ── */}
      <div className={styles.layout}>
        {/* Sidebar */}
        <nav className={styles.sidebar}>
          <p className={styles.sidebarLabel}>Settings</p>
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`${styles.navItem} ${active === item.id ? styles.navItemActive : ""}`}
              onClick={() => setActive(item.id)}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              {item.label}
            </button>
          ))}
          <div className={styles.sidebarDivider} />
          <p className={styles.sidebarLabel}>Navigate</p>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/dashboard")}>
            <span className={styles.navIcon}><GridIcon /></span>
            Dashboard
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/academic-terms")}>
            <span className={styles.navIcon}><CalendarIcon /></span>
            Academic Terms
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/curriculum/versions")}>
            <span className={styles.navIcon}><BookIcon /></span>
            Curriculum
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/sections")}>
            <span className={styles.navIcon}><LayersIcon /></span>
            Sections
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/teachers")}>
            <span className={styles.navIcon}><UsersIcon /></span>
            Teachers
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/rooms-venues")}>
            <span className={styles.navIcon}><BuildingIcon /></span>
            Rooms &amp; Venues
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/scheduling/manage")}>
            <span className={styles.navIcon}><SettingsIcon /></span>
            Scheduling
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/reports/section-schedules")}>
            <span className={styles.navIcon}><LinkIcon /></span>
            Reports
          </button>
          <button className={styles.navItem} onClick={() => router.push("/super-admin/user-role-management")}>
            <span className={styles.navIcon}><UsersIcon /></span>
            Account Management
          </button>
        </nav>

        {/* Content */}
        <div className={styles.content}>
          {active === "overview"      && <OverviewSection stats={stats} />}
          {active === "about"         && (
            <IntegrationSettingsForm
              initialHideAccountManagementNav={hideAccountManagementNav}
              onSave={showToast}
            />
          )}
          {active === "profile"       && <ProfileForm user={user} isOwner={isOwner} fullName={fullName} onSave={showToast} />}
          {active === "users" && isOwner && <UsersPanel currentUserId={user?.id} onSave={showToast} />}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`${styles.toast} ${toast.type === "error" ? styles.toastError : styles.toastSuccess}`}>
          <span className={styles.toastIcon}>
            {toast.type === "error" ? <AlertCircleIcon /> : <CheckCircleIcon />}
          </span>
          {toast.msg}
        </div>
      )}
    </>
  );
}

/* ── Overview section ──────────────────────────────────────────────────── */
function OverviewSection({ stats }) {
  const { teacherCount, programCount, versionCount, subjectCount,
          activeTerm, conflictCount, sectionCount, assignmentCount } = stats;

  const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

  const termLabel = activeTerm
    ? `${activeTerm.school_year} — ${activeTerm.is_summer ? "Summer Term" : (SEMESTER_LABEL[activeTerm.semester] ?? "")}`
    : null;

  return (
    <>
      {/* Stats */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconBlue}`}><GridIcon /></span>
          <div>
            <p className={styles.sectionTitle}>System Overview</p>
            <p className={styles.sectionSubtitle}>Live snapshot of all data across the system.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          {/* Active Term */}
          {termLabel ? (
            <div className={styles.termBanner}>
              <div className={styles.termBannerLeft}>
                <span className={styles.termBannerIcon}><CalendarIcon /></span>
                <div>
                  <p className={styles.termBannerLabel}>Active Term</p>
                  <p className={styles.termBannerValue}>{termLabel}</p>
                  <p className={styles.termBannerMeta}>
                    {activeTerm.is_locked ? "Schedule is locked" : "Schedule is open for editing"}
                  </p>
                </div>
              </div>
              <span className={`${styles.termBannerBadge} ${activeTerm.is_locked ? styles.termBadgeLocked : styles.termBadgeOpen}`}>
                {activeTerm.is_locked ? "Locked" : "Open"}
              </span>
            </div>
          ) : (
            <div className={styles.termBannerNone}>
              <AlertCircleIcon /> No active academic term — go to Academic Terms to set one.
            </div>
          )}

          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}><UsersIcon /></span>
              <div>
                <div className={styles.statValue}>{teacherCount}</div>
                <div className={styles.statName}>Teachers</div>
              </div>
            </div>
            <div className={styles.statCard}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}><BuildingIcon /></span>
              <div>
                <div className={styles.statValue}>{programCount}</div>
                <div className={styles.statName}>Programs</div>
              </div>
            </div>
            <div className={styles.statCard}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}><BookIcon /></span>
              <div>
                <div className={styles.statValue}>{versionCount}</div>
                <div className={styles.statName}>Curriculum</div>
              </div>
            </div>
            <div className={styles.statCard}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}><LayersIcon /></span>
              <div>
                <div className={styles.statValue}>{subjectCount}</div>
                <div className={styles.statName}>Active Subjects</div>
              </div>
            </div>
            <div className={styles.statCard}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}><GridIcon /></span>
              <div>
                <div className={styles.statValue}>{sectionCount}</div>
                <div className={styles.statName}>Sections</div>
              </div>
            </div>
            <div className={styles.statCard}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}><LinkIcon /></span>
              <div>
                <div className={styles.statValue}>{assignmentCount}</div>
                <div className={styles.statName}>Assignments</div>
              </div>
            </div>
            <div className={styles.statCard} style={{ gridColumn: "span 2" }}>
              <span className={`${styles.statIconWrap} ${styles.statIconBlue}`}>
                <AlertCircleIcon />
              </span>
              <div>
                <div className={styles.statValue} style={{ color: conflictCount > 0 ? "#dc2626" : undefined }}>
                  {conflictCount}
                </div>
                <div className={styles.statName}>Unresolved Conflicts</div>
              </div>
            </div>
          </div>

          {/* System health */}
          <div className={styles.healthGrid}>
            <div className={styles.healthCard}>
              <span className={`${styles.healthDot} ${styles.healthDotGreen}`} />
              <div>
                <div className={styles.healthLabel}>Database</div>
                <div className={styles.healthSub}>Connected — Supabase</div>
              </div>
            </div>
            <div className={styles.healthCard}>
              <span className={`${styles.healthDot} ${styles.healthDotGreen}`} />
              <div>
                <div className={styles.healthLabel}>Authentication</div>
                <div className={styles.healthSub}>Active — Session-based</div>
              </div>
            </div>
            <div className={styles.healthCard}>
              <span className={`${styles.healthDot} ${conflictCount > 0 ? styles.healthDotYellow : styles.healthDotGreen}`} />
              <div>
                <div className={styles.healthLabel}>Schedule Conflicts</div>
                <div className={styles.healthSub}>
                  {conflictCount > 0 ? `${conflictCount} unresolved` : "None detected"}
                </div>
              </div>
            </div>
            <div className={styles.healthCard}>
              <span className={`${styles.healthDot} ${activeTerm ? styles.healthDotGreen : styles.healthDotYellow}`} />
              <div>
                <div className={styles.healthLabel}>Active Term</div>
                <div className={styles.healthSub}>{termLabel ?? "Not configured"}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick links */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconSlate}`}><LinkIcon /></span>
          <div>
            <p className={styles.sectionTitle}>Quick Navigation</p>
            <p className={styles.sectionSubtitle}>Jump to key management pages.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <div className={styles.quickLinks}>
            <a className={styles.quickLink} href="/super-admin/academic-terms">
              <CalendarIcon /> Academic Terms
            </a>
            <a className={styles.quickLink} href="/super-admin/curriculum/versions">
              <BookIcon /> Curriculum Versions
            </a>
            <a className={styles.quickLink} href="/super-admin/curriculum/subjects">
              <LayersIcon /> Subjects
            </a>
            <a className={styles.quickLink} href="/super-admin/teachers">
              <UsersIcon /> Teachers
            </a>
            <a className={styles.quickLink} href="/super-admin/teachers/subject-assignments">
              <LinkIcon /> Subject Assignments
            </a>
            <a className={styles.quickLink} href="/super-admin/dashboard">
              <GridIcon /> Dashboard
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

/* ── Icons ─────────────────────────────────────────────────────────────── */
function SettingsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
    </svg>
  );
}

function UserCircleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function AlertCircleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}
