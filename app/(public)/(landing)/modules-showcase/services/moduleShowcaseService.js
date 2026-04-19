const modules = [
  {
    id: "scheduling",
    title: "Scheduling Engine",
    summary: "Plan, validate, and publish section schedules with deterministic rules.",
    capabilities: [
      "Conflict-aware subject and faculty assignment",
      "Venue and slot balancing",
      "Publish and regenerate controls",
      "Audit trail for all schedule actions",
    ],
  },
  {
    id: "enrollment",
    title: "Enrollment Workflow",
    summary: "Coordinate regular and irregular enrollment with structured approvals.",
    capabilities: [
      "Class offering visibility by term",
      "Irregular plan management",
      "Letter of intent tracking",
      "Section load monitoring",
    ],
  },
  {
    id: "grades",
    title: "Grade Management",
    summary: "Protect grade integrity from encoding to posted release.",
    capabilities: [
      "Teacher encoding workflow",
      "Posting compliance checks",
      "Sync health monitoring",
      "Posted-only student visibility",
    ],
  },
  {
    id: "recognition",
    title: "Academic Recognition",
    summary: "Publish achiever outcomes from validated and finalized records.",
    capabilities: [
      "Term and program-level recognition",
      "Policy-safe ranking output",
      "Criteria transparency links",
      "Publication ownership records",
    ],
  },
];

export function getModuleShowcase() {
  return modules;
}

