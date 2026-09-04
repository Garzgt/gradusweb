const heroContent = {
  eyebrow: "PSU Sto. Tomas Campus · Academic Platform",
  title: "Academic operations, finally in sync.",
  description:
    "Plan schedules, draft advising plans, post grades, and publish recognition in one trusted system built for institutional control.",
  actions: [
    {
      label: "Open Web System",
      href: "/login",
      variant: "primary",
    },
    {
      label: "Download Desktop App",
      href: "/downloads/desktop",
      variant: "secondary",
    },
    {
      label: "Get Mobile App",
      href: "/downloads/mobile",
      variant: "outline",
    },
  ],
  highlightTags: [
    "Deterministic scheduling engine",
    "Role-based control",
    "Audit-ready actions",
    "Posted-only grade visibility",
  ],
  stats: [
    {
      label: "Core Academic Workflow",
      value: "4 Stages",
    },
    {
      label: "Access Platforms",
      value: "Web + Desktop + Mobile",
    },
    {
      label: "Policy-first Governance",
      value: "Always On",
    },
  ],
};

export function getHeroContent() {
  return heroContent;
}

