// Status/version/size/link numbers come from DOWNLOAD_RELEASES (the downloads
// page's own service) so this landing teaser can never drift out of sync with
// the real /downloads page again.
import { DOWNLOAD_RELEASES } from "@/app/(public)/downloads/services/downloadsService";

const platformAccessCards = [
  {
    id: "web",
    title: "Web Platform",
    status: DOWNLOAD_RELEASES.web.status,
    imageSrc: "/PlatformImage/web-login.png",
    imageAlt: "Web admin sign-in screen",
    note: "For Super Admin workflows and institutional access.",
    metadata: ["Institutional access", "Secure login", "Live policy checks"],
    actionLabel: DOWNLOAD_RELEASES.web.actionLabel,
    actionHref: DOWNLOAD_RELEASES.web.actionHref,
  },
  {
    id: "mobile",
    title: "Mobile App",
    status: DOWNLOAD_RELEASES.mobile.status,
    imageSrc: "/PlatformImage/mobile/screenshot-7.png",
    imageAlt: "Mobile student sign-in screen",
    // Screenshot is portrait; show it uncropped instead of cover-cropping it
    // to fit the shared 16:9 box. Lighter than the screenshot's own navy
    // (#1a3c5e) on purpose, so the frame reads as a deliberate mat rather
    // than blending invisibly into the image.
    imageFit: "contain",
    imageBg: "#2a567f",
    note: "Student access for grades, schedules, and recognition updates.",
    metadata: [
      "Android support",
      `Latest package: ${DOWNLOAD_RELEASES.mobile.version}`,
      `Install size: ${DOWNLOAD_RELEASES.mobile.sizeLabel}`,
    ],
    actionLabel: "Get Mobile App",
    actionHref: "/downloads/mobile",
  },
  {
    id: "desktop",
    title: "Desktop App",
    status: DOWNLOAD_RELEASES.desktop.status,
    imageSrc: "/PlatformImage/desktop/screenshot-7.png",
    imageAlt: "Desktop teacher login screen",
    note: "Teacher-focused grading and encoding experience.",
    metadata: [
      "Windows support",
      `Latest package: ${DOWNLOAD_RELEASES.desktop.version}`,
      `Installer: ${DOWNLOAD_RELEASES.desktop.sizeLabel}`,
    ],
    actionLabel: "Download Desktop App",
    actionHref: "/downloads/desktop",
  },
];

export function getPlatformAccessCards() {
  return platformAccessCards;
}
