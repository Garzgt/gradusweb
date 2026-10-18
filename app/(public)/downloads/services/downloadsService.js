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
    version: "v1.0.1",
    sizeLabel: "88.3 MB",
    actionLabel: "Download for Windows",
    actionHref:
      "https://murnovdfkbgmxynw.public.blob.vercel-storage.com/desktop/Gradus_Teacher_v1.0.1.exe",
  },
  mobile: {
    status: "Available",
    available: true,
    version: "v1.0.1",
    sizeLabel: "93.0 MB",
    actionLabel: "Download for Mobile",
    actionHref:
      "https://murnovdfkbgmxynw.public.blob.vercel-storage.com/mobile/Gradus_Student_V1.0.1.apk",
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
    // Shown only in the hero banner on laptop/desktop widths (hidden on mobile).
    bannerPreview: { src: "/PlatformImage/loginDesktop.png", alt: "Teacher login screen" },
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
      { label: "Operating System", detail: "Windows 10 or later, 64-bit" },
      { label: "Storage", detail: "~400 MB free disk space" },
      { label: "Memory", detail: "4 GB RAM recommended" },
      { label: "Network", detail: "Internet connection required for login and grade sync" },
    ],
    screenshots: [
      { src: "/PlatformImage/loginDesktop.png", alt: "Teacher login screen" },
      { src: "/PlatformImage/desktop/screenshot-1.png", alt: "Teacher dashboard — class overview and term summary" },
      { src: "/PlatformImage/desktop/screenshot-2.png", alt: "My Classes — section selector" },
      { src: "/PlatformImage/desktop/screenshot-3.png", alt: "Official class roster" },
      { src: "/PlatformImage/desktop/screenshot-4.png", alt: "Gradebook — component weight settings" },
      { src: "/PlatformImage/desktop/screenshot-5.png", alt: "Gradebook — quiz and activity scores" },
      { src: "/PlatformImage/desktop/screenshot-6.png", alt: "Scores — midterm meeting entry" },
      { src: "/PlatformImage/desktop/screenshot-7.png", alt: "Submission Center — grade sheet export" },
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
    platformLabel: "Mobile App · Mobile OS",
    logoSrc: "/PlatformImage/mobile-app-icon.png",
    logoAlt: "GRADUS Student Mobile app icon",
    title: "GRADUS Student Mobile",
    developer: "GRADUS Capstone Team",
    category: "Education · Mobile App",
    screenshotOrientation: "portrait",
    // Shown only in the hero banner on laptop/desktop widths (hidden on mobile).
    bannerPreview: { src: "/PlatformImage/loginMobile.png", alt: "Sign-in screen" },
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
      { label: "Operating System", detail: "Android OS 7 to 16" },
      { label: "Storage", detail: "~100 MB free storage" },
      { label: "Permissions", detail: "Notifications" },
      { label: "Network", detail: "Internet connection required for login and to load grades" },
    ],
    screenshots: [
      { src: "/PlatformImage/loginMobile.png", alt: "Sign-in screen" },
      { src: "/PlatformImage/mobile/screenshot-1.png", alt: "Student home — GWA and active term overview" },
      { src: "/PlatformImage/mobile/screenshot-2.png", alt: "My Schedule — weekly class timetable" },
      { src: "/PlatformImage/mobile/screenshot-3.png", alt: "My Grades — GWA and subject grade cards" },
      { src: "/PlatformImage/mobile/screenshot-4.png", alt: "Subject grade detail breakdown" },
      { src: "/PlatformImage/mobile/screenshot-5.png", alt: "My Recognition — live ranking and earned honors" },
      { src: "/PlatformImage/mobile/screenshot-6.png", alt: "Honor Criteria — President's List and Dean's List requirements" },
      { src: "/PlatformImage/mobile/screenshot-7.png", alt: "Evaluation Viewer — scan your PSU evaluation" },
      { src: "/PlatformImage/mobile/screenshot-8.png", alt: "Build Plan — pick a teacher for your subject" },
      { src: "/PlatformImage/mobile/screenshot-9.png", alt: "Advising Form Preview — schedule and total units" },
      { src: "/PlatformImage/mobile/screenshot-10.png", alt: "Student profile" },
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
