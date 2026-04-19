const teamCards = [
  {
    id: "team-core",
    title: "Core Engineering Team",
    imageSrc: "/images/gradus-logo-new.png",
    imageAlt: "Core engineering team placeholder portrait",
    status: "Profile publication pending consent and final approval.",
  },
  {
    id: "team-frontend",
    title: "Frontend Experience Group",
    imageSrc: "/images/psu-logo.png",
    imageAlt: "Frontend experience group placeholder portrait",
    status: "Portrait and profile details will appear after approval workflow.",
  },
  {
    id: "team-platform",
    title: "Platform And Governance Group",
    imageSrc: "/images/landing-hero.jpg",
    imageAlt: "Platform and governance team placeholder visual",
    status: "Public profile cards are prepared with policy-safe release controls.",
  },
];

const outcomeStats = [
  {
    id: "cycle-time",
    metric: "42%",
    label: "Faster schedule publication cycle",
  },
  {
    id: "ops-visibility",
    metric: "24/7",
    label: "Role-based access visibility",
  },
  {
    id: "grade-governance",
    metric: "100%",
    label: "Posted-only grade policy enforcement",
  },
];

const testimonialContent = {
  teamCards,
  outcomeStats,
  complianceNote:
    "Only approved team members with consent are shown in public profile sections.",
};

export function getTestimonialContent() {
  return testimonialContent;
}

