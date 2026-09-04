// Single source of truth for release status/version/size/links.
// platformAccessService.js (landing page teaser cards) imports DOWNLOAD_RELEASES
// from here so the landing page and this downloads flow can never show
// conflicting numbers again.
//
// Both files are hosted on Vercel Blob (store "gradus-releases", connected to
// this project) — uploaded via `vercel blob put`, verified as direct
// one-click downloads (Content-Disposition: attachment, correct
// Content-Length, no landing page). Re-upload and update these URLs whenever
// a new version ships.
export const DOWNLOAD_RELEASES = {
  web: {
    status: "Available",
    available: true,
    version: null,
    sizeLabel: null,
    actionLabel: "Open Web System",
    actionHref: "/login",
  },
  desktop: {
    status: "Available",
    available: true,
    version: "v1.0.0",
    sizeLabel: "88.3 MB",
    actionLabel: "Download for Windows",
    actionHref:
      "https://murnovdfkbgmxynw.public.blob.vercel-storage.com/desktop/GRADUS-Teacher-Setup-1.0.0-Oh5jqYfSzCPOpnPJ1Ho6rTj7IGWOoz.exe",
  },
  mobile: {
    status: "Available",
    available: true,
    version: "v1.0.0",
    sizeLabel: "92.9 MB",
    actionLabel: "Download for Android",
    actionHref:
      "https://murnovdfkbgmxynw.public.blob.vercel-storage.com/mobile/GRADUS-Student-1.0.0.apk",
  },
};

// Theme accents pulled from each app's own real color tokens (not the site's
// maroon) so every card reads as that platform's actual look:
// - Desktop: Desktop/Gradus/src/styles/colors.css (--app-shell-header, --app-primary, --app-accent)
// - Mobile:  Mobile/Gradus/src/styles/colors.js (headerBg, primary, primaryLight)
const downloadCards = [
  {
    id: "desktop",
    platformLabel: "Desktop App · Windows",
    logoSrc: "/PlatformImage/desktop-app-icon.png",
    logoAlt: "GRADUS Teacher Desktop app icon",
    title: "GRADUS Teacher Desktop",
    developer: "GRADUS Capstone Team",
    category: "Education · Windows App",
    screenshotOrientation: "landscape",
    tagline: "Grading and encoding, built for teachers.",
    description:
      "Install on your Windows PC for the full grading workflow: gradebook computation, attendance, and classlist import in one desktop app.",
    features: [
      "Midterm & final grade computation (SOG included)",
      "Attendance tracking per class",
      "Classlist import from Excel",
      "Signs in with your GRADUS teacher account",
    ],
    requirements: [
      "Windows 10 or later (64-bit)",
      "~200 MB free disk space",
      "Internet connection for login & sync",
    ],
    heroImageSrc: "/PlatformImage/DesktopTemporary.png",
    heroImageAlt: "Desktop app grading and encoding preview",
    screenshots: [
      { src: "/PlatformImage/DesktopTemporary.png", alt: "Desktop app — gradebook" },
      { src: "/PlatformImage/DesktopTemporary.png", alt: "Desktop app — attendance" },
      { src: "/PlatformImage/DesktopTemporary.png", alt: "Desktop app — class roster" },
    ],
    // iconBg backs the transparent icon.png with Mobile's real navy (#1a3c5e)
    // so both platform icons read as a matched set instead of one navy tile
    // (Mobile's is baked into its PNG) and one pale-blue tile (Desktop's CSS fallback).
    theme: {
      accent: "#2a7ab6",
      accentDark: "#1e3a8a",
      accentBright: "#32c5d2",
      accentSoft: "#deedf7",
      iconBg: "#1a3c5e",
    },
    ...DOWNLOAD_RELEASES.desktop,
  },
  {
    id: "mobile",
    platformLabel: "Mobile App · Android",
    logoSrc: "/PlatformImage/mobile-app-icon.png",
    logoAlt: "GRADUS Student Mobile app icon",
    title: "GRADUS Student Mobile",
    developer: "GRADUS Capstone Team",
    category: "Education · Android App",
    screenshotOrientation: "portrait",
    tagline: "Grades, advising, and recognition in your pocket.",
    description:
      "Track grades and GWA in real time, build your advising plan, check enrollment status, and follow recognition rankings — all from your phone.",
    features: [
      "Real-time grades & GWA summary",
      "Advising plan builder & enrollment status",
      "Recognition rankings and honor tracking",
      "Push notifications for posted grades",
    ],
    requirements: [
      "Android smartphone (recent OS version)",
      "~100 MB free storage",
      "Internet connection for login & sync",
    ],
    heroImageSrc: "/PlatformImage/MobileTemporary.png",
    heroImageAlt: "Mobile app grades and recognition preview",
    screenshots: [
      { src: "/PlatformImage/MobileTemporary.png", alt: "Mobile app — grades" },
      { src: "/PlatformImage/MobileTemporary.png", alt: "Mobile app — advising plan" },
      { src: "/PlatformImage/MobileTemporary.png", alt: "Mobile app — recognition" },
    ],
    // iconBg is moot here — Mobile's icon.png already has this navy baked in
    // (opaque, no transparency) — kept identical to Desktop's for a shared data model.
    theme: {
      accent: "#2a7ab6",
      accentDark: "#1a3c5e",
      accentBright: "#4a9fd4",
      accentSoft: "#eff6ff",
      iconBg: "#1a3c5e",
    },
    ...DOWNLOAD_RELEASES.mobile,
  },
];

export function getDownloadCards() {
  return downloadCards;
}

export function getDownloadCard(id) {
  return downloadCards.find((card) => card.id === id) ?? null;
}
