import { getSystemStats } from "./services/systemSettingsService";
import { getSession } from "../../../../lib/auth/sessionGuard";
import { isUserOwner } from "../../../../lib/auth/ownerGuard";
import { getHideAccountManagementNav } from "../../../../lib/navigationSettings";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import SystemSettingsClient from "./components/SystemSettingsClient";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  let stats = {
    teacherCount: 0, programCount: 0, versionCount: 0, subjectCount: 0,
    activeTerm: null, conflictCount: 0, sectionCount: 0, assignmentCount: 0,
  };

  let user = null;
  let isOwner = false;
  let hideAccountManagementNav = false;
  let fullName = null;

  try {
    const [fetchedStats, session, hideNav] = await Promise.all([
      getSystemStats(),
      getSession(),
      getHideAccountManagementNav(),
    ]);
    stats = fetchedStats;
    user  = session?.user ?? null;
    hideAccountManagementNav = hideNav;
    // Gates the Users tab below — only the owner can see or use it. Also
    // re-enforced server-side on every call the tab makes
    // (app/api/super-admin/user-role-management/admins/route.js); this is
    // just what decides whether the tab is even rendered.
    if (user) {
      isOwner = await isUserOwner(user.id);
      // profiles.full_name, not user.user_metadata — that's the name every
      // other part of the app (Users list, Audit Logs actor name) actually
      // reads, so the Profile tab has to show the same source of truth.
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .maybeSingle();
      fullName = profile?.full_name ?? null;
    }
  } catch (err) {
    console.error("[system-settings/page]", err);
  }

  return (
    <main className={styles.page}>
      <SystemSettingsClient
        stats={stats}
        user={user}
        isOwner={isOwner}
        fullName={fullName}
        hideAccountManagementNav={hideAccountManagementNav}
      />
    </main>
  );
}
