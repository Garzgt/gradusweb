const platformAccessCards = [
  {
    id: "web",
    title: "Web Platform",
    status: "Available",
    imageSrc: "/images/landing-hero.jpg",
    imageAlt: "Web dashboard preview",
    note: "For Super Admin and Program Coordinator Admin workflows.",
    metadata: ["Institutional access", "Secure login", "Live policy checks"],
    actionLabel: "Open Web System",
    actionHref: "/login",
  },
  {
    id: "desktop",
    title: "Desktop App",
    status: "Available",
    imageSrc: "/images/login-bg.jpg",
    imageAlt: "Desktop app login and grading preview",
    note: "Teacher-focused grading and encoding experience.",
    metadata: ["Windows support", "Latest package: v1.0.0", "Installer: 184 MB"],
    actionLabel: "Download Desktop App",
    actionHref: "/downloads#desktop",
  },
  {
    id: "mobile",
    title: "Mobile App",
    status: "Beta",
    imageSrc: "/images/landing-hero.jpg",
    imageAlt: "Mobile learning access preview",
    note: "Student access for grades, schedules, and recognition updates.",
    metadata: ["Android beta", "iOS pilot queue", "QR quick access"],
    qrCodes: [
      {
        src: "/qr/android-install.png",
        alt: "Android install QR",
        label: "Android",
      },
      {
        src: "/qr/ios-install.png",
        alt: "iOS install QR",
        label: "iOS",
      },
    ],
    actionLabel: "Get Mobile App",
    actionHref: "/downloads#mobile",
  },
];

export function getPlatformAccessCards() {
  return platformAccessCards;
}

