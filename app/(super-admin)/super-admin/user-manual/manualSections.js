// Single source of truth for the Manual's table of contents — used by
// UserManualShell.jsx for the left-side nav and by the Getting Started
// page's own overview cards, so the two can never list sections
// differently or in a different order.
export const MANUAL_SECTIONS = [
  { href: "/super-admin/user-manual", number: "", label: "Getting Started" },
  { href: "/super-admin/user-manual/full-walkthrough", number: "", label: "Full Walkthrough" },
  { href: "/super-admin/user-manual/academic-terms", number: "1", label: "Academic Terms" },
  { href: "/super-admin/user-manual/curriculum", number: "2", label: "Curriculum" },
  { href: "/super-admin/user-manual/sections", number: "3", label: "Sections" },
  { href: "/super-admin/user-manual/teachers", number: "4", label: "Teachers" },
  { href: "/super-admin/user-manual/rooms-venues", number: "5", label: "Rooms and Venues" },
  { href: "/super-admin/user-manual/scheduling-setup", number: "6", label: "Scheduling: Setup" },
  { href: "/super-admin/user-manual/scheduling-generate", number: "7", label: "Scheduling: Generate" },
  { href: "/super-admin/user-manual/scheduling-manage", number: "8", label: "Scheduling: Manage" },
  { href: "/super-admin/user-manual/scheduling-conflicts", number: "9", label: "Scheduling: Conflicts" },
  { href: "/super-admin/user-manual/scheduling-publish", number: "10", label: "Scheduling: Publish" },
  { href: "/super-admin/user-manual/scheduling-history", number: "11", label: "Scheduling: History" },
  { href: "/super-admin/user-manual/reports-exports", number: "12", label: "Reports and Exports" },
];
