export const SUPER_ADMIN_HOME = "/super-admin/dashboard";

export const SUPER_ADMIN_NAVIGATION = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/super-admin/dashboard",
    icon: "dashboard",
  },
  {
    key: "academic-terms",
    label: "Academic Terms",
    href: "/super-admin/academic-terms",
    icon: "calendar",
  },
  {
    key: "curriculum",
    label: "Curriculum",
    href: "/super-admin/curriculum",
    icon: "curriculum",
    children: [
      {
        key: "programs",
        label: "Departments",
        href: "/super-admin/curriculum/programs",
      },
      {
        key: "curriculum-versions",
        label: "Curriculum Versions",
        href: "/super-admin/curriculum/versions",
      },
      { key: "subjects", label: "Subjects", href: "/super-admin/curriculum/subjects" },
    ],
  },
  {
    key: "sections",
    label: "Sections",
    href: "/super-admin/sections",
    icon: "sections",
  },
  {
    key: "teachers",
    label: "Teachers",
    href: "/super-admin/teachers",
    icon: "teachers",
    children: [
      { key: "teacher-list", label: "Teacher List", href: "/super-admin/teachers/list" },
      {
        key: "availability",
        label: "Availability",
        href: "/super-admin/teachers/availability",
      },
      {
        key: "subject-assignments",
        label: "Subject Assignments",
        href: "/super-admin/teachers/subject-assignments",
      },
    ],
  },
  {
    key: "rooms-venues",
    label: "Rooms and Venues",
    href: "/super-admin/rooms-venues",
    icon: "venues",
  },
  {
    key: "scheduling",
    label: "Scheduling",
    href: "/super-admin/scheduling",
    icon: "scheduling",
    children: [
      { key: "setup", label: "Setup", href: "/super-admin/scheduling/setup" },
      { key: "generate", label: "Generate", href: "/super-admin/scheduling/generate" },
      { key: "manage", label: "Manage", href: "/super-admin/scheduling/manage" },
      { key: "conflicts", label: "Conflicts", href: "/super-admin/scheduling/conflicts" },
      { key: "publish", label: "Publish", href: "/super-admin/scheduling/publish" },
      {
        key: "history",
        label: "Publication History",
        href: "/super-admin/scheduling/history",
      },
    ],
  },
  {
    key: "enrollment-oversight",
    label: "Enrollment Oversight",
    href: "/super-admin/enrollment-oversight",
    icon: "enrollment",
    children: [
      {
        key: "loi-monitoring",
        label: "LOI Monitoring",
        href: "/super-admin/enrollment-oversight/loi-monitoring",
      },
      {
        key: "irregular-monitoring",
        label: "Irregular Plan Monitoring",
        href: "/super-admin/enrollment-oversight/irregular-monitoring",
      },
      {
        key: "escalations",
        label: "Escalations and Overrides",
        href: "/super-admin/enrollment-oversight/escalations",
      },
      {
        key: "capacity-watch",
        label: "Capacity Watch",
        href: "/super-admin/enrollment-oversight/capacity-watch",
      },
    ],
  },
  {
    key: "grade-oversight",
    label: "Grade Oversight",
    href: "/super-admin/grade-oversight/posting-compliance",
    icon: "grades",
    children: [
      {
        key: "posting-compliance",
        label: "Posting Compliance",
        href: "/super-admin/grade-oversight/posting-compliance",
      },
      {
        key: "grade-status",
        label: "Grade Status Monitor",
        href: "/super-admin/grade-oversight/grade-status",
      },
      {
        key: "sync-health",
        label: "Grade Sync Health",
        href: "/super-admin/grade-oversight/sync-health",
      },
    ],
  },
  {
    key: "reports",
    label: "Reports and Exports",
    href: "/super-admin/reports",
    icon: "reports",
    children: [
      {
        key: "section-schedules",
        label: "Schedule Reports (Section)",
        href: "/super-admin/reports/section-schedules",
      },
      {
        key: "teacher-schedules",
        label: "Schedule Reports (Teacher)",
        href: "/super-admin/reports/teacher-schedules",
      },
      {
        key: "venue-schedules",
        label: "Schedule Reports (Venue)",
        href: "/super-admin/reports/room-venue-schedules",
      },
      {
        key: "print-export",
        label: "Print and Export",
        href: "/super-admin/reports/print-export",
      },
    ],
  },
  {
    key: "audit-logs",
    label: "Audit Logs",
    href: "/super-admin/audit-logs",
    icon: "audit",
  },
  {
    key: "user-role-management",
    label: "User and Role Management",
    href: "/super-admin/user-role-management",
    icon: "users",
    children: [
      {
        key: "program-coordinators",
        label: "Program Coordinator Accounts",
        href: "/super-admin/user-role-management/admins",
      },
      {
        key: "teacher-accounts",
        label: "Teacher Accounts",
        href: "/super-admin/user-role-management/teachers",
      },
      {
        key: "access-policies",
        label: "Access Policies",
        href: "/super-admin/user-role-management/access-policies",
      },
    ],
  },
  {
    key: "system-settings",
    label: "System Settings",
    href: "/super-admin/system-settings",
    icon: "settings",
  },
  {
    key: "profile",
    label: "Profile",
    href: "/super-admin/profile",
    icon: "profile",
  },
];

function normalizePathname(pathname = "") {
  if (!pathname) return "";
  return pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
}

export function isPathActive(pathname, href) {
  const current = normalizePathname(pathname);
  const target = normalizePathname(href);

  if (!current || !target) return false;
  return current === target || current.startsWith(`${target}/`);
}

export function isNavItemActive(pathname, item) {
  if (isPathActive(pathname, item.href)) return true;
  return (item.children ?? []).some((child) => isPathActive(pathname, child.href));
}

export function getActiveSuperAdminTrail(pathname) {
  for (const item of SUPER_ADMIN_NAVIGATION) {
    for (const child of item.children ?? []) {
      // Check submenu links first so child pages render Home > Parent > Child.
      // Skip aliases that point to the same href as the parent item.
      if (child.href !== item.href && isPathActive(pathname, child.href)) {
        return {
          section: item.label,
          sectionHref: item.href,
          current: child.label,
          currentHref: child.href,
        };
      }
    }

    if (isPathActive(pathname, item.href)) {
      return {
        section: item.label,
        sectionHref: item.href,
        current: item.label,
        currentHref: item.href,
      };
    }
  }

  return {
    section: "Super Admin",
    sectionHref: SUPER_ADMIN_HOME,
    current: "Overview",
    currentHref: SUPER_ADMIN_HOME,
  };
}
