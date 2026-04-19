const teamMembers = [
  {
    id: "member-adviser",
    name: "Faith Sitchon",
    initials: "FS",
    unit: "Advisory",
    role: "Project Adviser",
    responsibility: "Guides project direction, quality standards, and academic alignment.",
    imageSrc: "",
    imageAlt: "Formal portrait placeholder for Faith Sitchon",
  },
  {
    id: "member-gary",
    name: "Gary Noche",
    initials: "GN",
    unit: "Development",
    role: "Project Manager / Lead Developer",
    responsibility: "Leads delivery and also handles full-stack development across key modules.",
    imageSrc: "/images/team/Gary-Noche.png",
    imageAlt: "Formal portrait of Gary Noche",
  },
  {
    id: "member-ejsziekiel",
    name: "Ejsziekiel Salonga",
    initials: "ES",
    unit: "Design And QA",
    role: "UI/UX Designer And Frontend Support",
    responsibility: "Designs interface flows and supports frontend implementation quality.",
    imageSrc: "/images/team/Ejsziekiel-Salonga.jpg",
    imageAlt: "Formal portrait of Ejsziekiel Salonga",
  },
  {
    id: "member-renz",
    name: "Renz Maniacup",
    initials: "RM",
    unit: "Design And QA",
    role: "QA Tester And System Tester",
    responsibility: "Runs quality checks, system tests, and validation of release readiness.",
    imageSrc: "/images/team/Renz-Maniacup.jpeg",
    imageAlt: "Formal portrait of Renz Maniacup",
  },
  {
    id: "member-gemia",
    name: "Gemia Caro",
    initials: "GC",
    unit: "Research And Documentation",
    role: "Documentation Specialist And Data Gathering Lead",
    responsibility: "Leads documentation accuracy and structured data collection activities.",
    imageSrc: "/images/team/Gemia-Caro.jpeg",
    imageAlt: "Formal portrait of Gemia Caro",
  },
  {
    id: "member-angelica",
    name: "Angelica Cousart",
    initials: "AC",
    unit: "Research And Documentation",
    role: "Research Analyst And Requirements Analyst",
    responsibility: "Analyzes requirements and research findings to support product decisions.",
    imageSrc: "/images/team/Angelica-Cousart.jpeg",
    imageAlt: "Formal portrait of Angelica Cousart",
  },
];

const testimonialContent = {
  kicker: "Team Behind GRADUS",
  heading: "Meet The People Behind GRADUS",
  subtitle: "Structured by advisory, development, quality, and documentation responsibilities.",
  teamMembers,
  complianceNote:
    "Only approved team members with consent should be shown in public team sections.",
};

export function getTestimonialContent() {
  return testimonialContent;
}

