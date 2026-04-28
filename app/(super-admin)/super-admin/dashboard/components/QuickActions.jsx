import Link from "next/link";
import styles from "./QuickActions.module.css";

const ACTIONS = [
  {
    label: "Manage Scheduling",
    description: "Configure, generate, and publish schedules.",
    href: "/super-admin/scheduling/setup",
    accent: "blue",
  },
  {
    label: "Grade Compliance",
    description: "Check teacher grade posting progress.",
    href: "/super-admin/grade-oversight/posting-compliance",
    accent: "green",
  },
  {
    label: "Manage Sections",
    description: "Create and edit class sections for the active term.",
    href: "/super-admin/sections",
    accent: "purple",
  },
  {
    label: "Audit Logs",
    description: "Review critical action history and overrides.",
    href: "/super-admin/audit-logs",
    accent: "slate",
  },
  {
    label: "User Management",
    description: "Manage teacher accounts and access policies.",
    href: "/super-admin/user-role-management/teachers",
    accent: "slate",
  },
];

export default function QuickActions() {
  return (
    <div className={styles.card}>
      <h2 className={styles.heading}>Quick Actions</h2>
      <div className={styles.list}>
        {ACTIONS.map((action) => (
          <Link key={action.href} href={action.href} className={`${styles.action} ${styles[action.accent]}`}>
            <span className={styles.actionLabel}>{action.label}</span>
            <span className={styles.actionDesc}>{action.description}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
