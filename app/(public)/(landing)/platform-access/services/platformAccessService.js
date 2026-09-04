// Status/version/size/link numbers come from DOWNLOAD_RELEASES (the downloads
// page's own service) so this landing teaser can never drift out of sync with
// the real /downloads page again.
import { DOWNLOAD_RELEASES } from "@/app/(public)/downloads/services/downloadsService";

const platformAccessCards = [
  {
    id: "web",
    title: "Web Platform",
    status: DOWNLOAD_RELEASES.web.status,
    imageSrc: "/PlatformImage/WebTemporary.png",
    imageAlt: "Web dashboard preview",
    note: "For Super Admin workflows and institutional access.",
    metadata: ["Institutional access", "Secure login", "Live policy checks"],
    actionLabel: DOWNLOAD_RELEASES.web.actionLabel,
    actionHref: DOWNLOAD_RELEASES.web.actionHref,
  },
  {
    id: "desktop",
    title: "Desktop App",
    status: DOWNLOAD_RELEASES.desktop.status,
    imageSrc: "/PlatformImage/DesktopTemporary.png",
    imageAlt: "Desktop app login and grading preview",
    note: "Teacher-focused grading and encoding experience.",
    metadata: [
      "Windows support",
      `Latest package: ${DOWNLOAD_RELEASES.desktop.version}`,
      `Installer: ${DOWNLOAD_RELEASES.desktop.sizeLabel}`,
    ],
    actionLabel: "Download Desktop App",
    actionHref: "/downloads/desktop",
  },
  {
    id: "mobile",
    title: "Mobile App",
    status: DOWNLOAD_RELEASES.mobile.status,
    imageSrc: "/PlatformImage/MobileTemporary.png",
    imageAlt: "Mobile learning access preview",
    note: "Student access for grades, schedules, and recognition updates.",
    metadata: [
      "Android support",
      `Latest package: ${DOWNLOAD_RELEASES.mobile.version}`,
      `Install size: ${DOWNLOAD_RELEASES.mobile.sizeLabel}`,
    ],
    actionLabel: "Get Mobile App",
    actionHref: "/downloads/mobile",
  },
];

export function getPlatformAccessCards() {
  return platformAccessCards;
}
