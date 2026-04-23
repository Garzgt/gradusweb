import { getDashboardData } from "./services/superAdminDashboardService";
import ActiveTermBanner from "./components/ActiveTermBanner";
import GlobalKpiCards from "./components/GlobalKpiCards";
import QuickActions from "./components/QuickActions";
import IssueRadar from "./components/IssueRadar";
import styles from "./dashboard.module.css";

export default async function DashboardPage() {
  const data = await getDashboardData();

  return (
    <div className={styles.page}>
      <ActiveTermBanner activeTerm={data.activeTerm} />
      <GlobalKpiCards
        pendingLois={data.pendingLois}
        activeSections={data.activeSections}
        unresolvedConflicts={data.unresolvedConflicts}
        gradePostingPct={data.gradePostingPct}
      />
      <div className={styles.lowerGrid}>
        <QuickActions />
        <IssueRadar
          activeTerm={data.activeTerm}
          unresolvedConflicts={data.unresolvedConflicts}
          pendingLois={data.pendingLois}
          pendingIrregularPlans={data.pendingIrregularPlans}
          hasPublishedSchedule={data.hasPublishedSchedule}
        />
      </div>
    </div>
  );
}
