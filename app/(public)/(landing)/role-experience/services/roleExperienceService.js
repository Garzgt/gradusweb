const roleProfiles = [
  {
    id: "super-admin",
    title: "Super Admin",
    canDo: [
      "Own scheduling policy and publication flow",
      "Review audit records across domains",
      "Manage access policies and system settings",
    ],
    cannotDo: [
      "Bypass final publication policy checks",
      "Expose unposted student grades publicly",
    ],
    dailyFlow: "Review readiness, publish approved outcomes, and monitor governance health.",
  },
  {
    id: "program-coordinator",
    title: "Program Coordinator Admin",
    canDo: [
      "View published schedules and section readiness for own program",
      "Guide students in-person using published schedule data",
      "Track teacher and venue assignments (read-only)",
    ],
    cannotDo: [
      "Approve enrollment or advising plans inside the system",
      "Change super-admin-only global policies",
    ],
    dailyFlow: "Verify published schedules and provide in-person academic guidance to students.",
  },
  {
    id: "teacher",
    title: "Teacher",
    canDo: [
      "Encode and submit grades in workflow",
      "Track assigned schedules and class loads",
      "Receive posting and compliance notifications",
    ],
    cannotDo: [
      "Modify institutional ranking criteria",
      "View restricted admin governance controls",
    ],
    dailyFlow: "Deliver classes, encode grades, and complete posting milestones on time.",
  },
  {
    id: "student",
    title: "Student",
    canDo: [
      "View posted grades and schedules",
      "Check recognized achiever outcomes",
      "Access mobile-first updates",
    ],
    cannotDo: [
      "See draft grade states",
      "Access administrative controls",
    ],
    dailyFlow: "Track official academic progress after records are posted and approved.",
  },
];

export function getRoleProfiles() {
  return roleProfiles;
}

