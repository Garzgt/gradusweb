const faqItems = [
  {
    id: "faq-web-access",
    question: "Who can access the GRADUS web system?",
    answer:
      "The web platform is for role-authorized users such as Super Admin and Program Coordinator Admin, based on institutional access policy.",
  },
  {
    id: "faq-desktop-download",
    question: "Where do teachers download the desktop app?",
    answer:
      "The latest desktop installer is available in the GRADUS Downloads page together with version notes and compatibility details.",
  },
  {
    id: "faq-student-grades",
    question: "How do students view grades?",
    answer:
      "Students can view grades only after records are posted and finalized. Draft and in-progress grade states are not publicly visible.",
  },
  {
    id: "faq-posted-only",
    question: "Why is grade visibility posted-only?",
    answer:
      "Posted-only visibility protects fairness, minimizes confusion, and ensures students see only institutionally approved outcomes.",
  },
  {
    id: "faq-support",
    question: "How can we request support?",
    answer:
      "Use the contact block in the footer or email support through official GRADUS channels for account, access, and workflow concerns.",
  },
];

export function getFaqItems() {
  return faqItems;
}

