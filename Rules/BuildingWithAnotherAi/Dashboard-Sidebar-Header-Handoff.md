# GRADUS Dashboard Sidebar + Header Handoff Prompt

Copy this entire document into another AI and ask it to implement exactly what is described.

## 1) Goal
Build production-ready dashboard shell UI for both Program Coordinator Admin and Super Admin in this repository:
- Sidebar
- Header
- Shared navigation item component
- Proper layout wiring in both route-group layouts
- Responsive behavior (desktop + mobile)
- Accessibility and keyboard support

This codebase currently has placeholders for these files, so build from scratch without breaking route guards.

## 2) Critical Context (Do Not Ignore)
- Framework: Next.js App Router (version 16.x in this repo), React 19.
- The repo includes a warning that this Next.js version has breaking changes. Read relevant docs in node_modules/next/dist/docs/ before coding.
- Language in this project is mostly .jsx and .js right now. Keep that style for this task.
- Do not add new dependencies.
- Use CSS Modules for component styles.
- Keep aliases using @/ imports.
- Existing layout guards must remain in place:
  - app/(admin)/layout.jsx calls requireAdminRole([ROLES.PROGRAM_COORDINATOR])
  - app/(super-admin)/layout.jsx calls requireAdminRole([ROLES.SUPER_ADMIN])

## 3) Source-of-Truth Rules
Follow these rules in this priority order:

1. Real repo files are highest priority.
2. app/globals.css brand tokens are required visual source.
3. Role boundaries from config/roles.js and auth guards are mandatory.
4. Legacy docs that conflict with current repo visuals are lower priority.

Important conflict resolution:
- Some old docs mention a generic red palette (#ef4444 family).
- This repo already defines maroon/gold brand tokens in app/globals.css.
- For this dashboard shell task, follow maroon/gold from app/globals.css.

## 4) Required Color Scheme (Use These)
Use these existing tokens from app/globals.css where possible:
- --brand-primary: #800000
- --brand-primary-hover: #660000
- --brand-primary-active: #920003
- --accent-primary: #ffb400
- --accent-primary-hover: #cc9000
- --accent-soft: #fff0cc
- --text-primary: #2c2e36
- --text-secondary: #666666
- --bg-page: #ffffff
- --bg-surface: #f8f9fa
- --border-default: #dee2e6
- --focus-ring: #ffb400

If you need extra shades for depth, keep in the same family used by existing auth/landing UI (maroon + gold), not Tailwind red defaults.

## 5) Files To Create / Update
Implement these files explicitly.

### Update
- app/(admin)/layout.jsx
- app/(admin)/layout.module.css
- app/(super-admin)/layout.jsx
- app/(super-admin)/layout.module.css
- components/layout/AdminHeader.jsx
- components/layout/AdminSidebar.jsx
- components/layout/SuperAdminHeader.jsx
- components/layout/SuperAdminSidebar.jsx
- components/layout/SidebarNavItem.jsx
- config/navigation.js

### Create (new CSS modules and optional shell helper)
- components/layout/AdminHeader.module.css
- components/layout/AdminSidebar.module.css
- components/layout/SuperAdminHeader.module.css
- components/layout/SuperAdminSidebar.module.css
- components/layout/SidebarNavItem.module.css

Optional but recommended if state sharing is cleaner:
- components/layout/DashboardShellClient.jsx
- components/layout/DashboardShellClient.module.css

## 6) Required Route Structure For Sidebar Menus
Derive menu links from existing folders.

### Program Coordinator Admin base: /admin
Use these links:
- /admin/dashboard
- /admin/enrollment/class-offerings
- /admin/enrollment/loi
- /admin/enrollment/irregular-plans
- /admin/program-schedules/sections
- /admin/program-schedules/teachers
- /admin/program-schedules/venues
- /admin/grade-oversight
- /admin/reports
- /admin/students
- /admin/notifications
- /admin/profile

### Super Admin base: /super-admin
Use these links:
- /super-admin/dashboard
- /super-admin/academic-terms
- /super-admin/curriculum
- /super-admin/curriculum/programs
- /super-admin/curriculum/subjects
- /super-admin/curriculum/versions
- /super-admin/sections
- /super-admin/rooms-venues
- /super-admin/teachers
- /super-admin/teachers/list
- /super-admin/teachers/availability
- /super-admin/teachers/subject-assignments
- /super-admin/scheduling
- /super-admin/scheduling/setup
- /super-admin/scheduling/generate
- /super-admin/scheduling/manage
- /super-admin/scheduling/conflicts
- /super-admin/scheduling/publish
- /super-admin/scheduling/history
- /super-admin/enrollment-oversight
- /super-admin/enrollment-oversight/loi-monitoring
- /super-admin/enrollment-oversight/irregular-monitoring
- /super-admin/enrollment-oversight/escalations
- /super-admin/grade-oversight/grade-status
- /super-admin/grade-oversight/posting-compliance
- /super-admin/grade-oversight/sync-health
- /super-admin/user-role-management
- /super-admin/user-role-management/admins
- /super-admin/user-role-management/teachers
- /super-admin/user-role-management/students
- /super-admin/user-role-management/access-policies
- /super-admin/reports
- /super-admin/reports/teacher-schedules
- /super-admin/reports/section-schedules
- /super-admin/reports/room-venue-schedules
- /super-admin/reports/print-export
- /super-admin/audit-logs
- /super-admin/notifications
- /super-admin/system-settings
- /super-admin/profile

## 7) Navigation Data Contract
In config/navigation.js, replace placeholder with explicit exports.

Expected shape:
```js
export const adminNavigation = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/admin/dashboard",
    icon: "dashboard",
  },
  {
    id: "enrollment",
    label: "Enrollment",
    icon: "enrollment",
    children: [
      { id: "class-offerings", label: "Class Offerings", href: "/admin/enrollment/class-offerings" },
      { id: "loi", label: "LOI Queue", href: "/admin/enrollment/loi" },
      { id: "irregular-plans", label: "Irregular Plans", href: "/admin/enrollment/irregular-plans" },
    ],
  },
];

export const superAdminNavigation = [/* full super-admin tree */];
```

Rules:
- Keep ids stable and unique.
- Top-level groups use children arrays.
- Leaf items have href.
- Keep labels human-readable for admins.

## 8) Component Behavior Requirements

### Sidebar
- Desktop:
  - Sticky/fixed left sidebar.
  - Scrollable nav region.
  - Active item highlight.
  - Group items can expand/collapse.
- Mobile:
  - Off-canvas drawer opened by header menu button.
  - Backdrop click closes drawer.
  - Escape key closes drawer.
- Interaction:
  - Clear hover, active, and focus-visible states.
  - Use aria-current="page" on active link.
  - For collapsible groups, use button + aria-expanded.

### Header
- Sticky top header in content area.
- Includes:
  - Menu toggle button (for mobile drawer)
  - Current section title (derive from pathname/nav map)
  - User mini profile area (role + email if available)
  - Logout action
- Logout flow:
  - POST to /api/auth/logout
  - Then navigate to /login
- Keep controls keyboard accessible.

### Shared SidebarNavItem
- Reusable item rendering for leaf and group nodes.
- Handles active state and nested child rendering.
- No duplicated logic between admin and super-admin sidebars.

## 9) Layout Wiring Requirements

### app/(admin)/layout.jsx
Must keep guard and wrap children with admin shell.

Pattern:
```jsx
import { requireAdminRole } from "../../lib/auth/requireRole";
import { ROLES } from "../../config/roles";
import AdminSidebar from "@/components/layout/AdminSidebar";
import AdminHeader from "@/components/layout/AdminHeader";
import styles from "./layout.module.css";

export default async function Layout({ children }) {
  const session = await requireAdminRole([ROLES.PROGRAM_COORDINATOR]);

  return (
    <div className={styles.shell}>
      <AdminSidebar session={session} />
      <div className={styles.contentColumn}>
        <AdminHeader session={session} />
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
```

### app/(super-admin)/layout.jsx
Same structure, but super-admin components and role guard remain super_admin.

## 10) Styling Rules
- CSS Modules only for component-level styles.
- Use global tokens from app/globals.css for brand consistency.
- Respect reduced motion.
- Keep animation subtle (200-300ms typical), no heavy motion in dashboard shell.
- Ensure contrast and focus rings are visible.
- Avoid flat default UI; create intentional, polished shell.

## 11) Accessibility Rules
- All icon-only buttons need aria-label.
- Proper heading hierarchy in header area.
- Keyboard nav must reach all sidebar items and group toggles.
- Focus should not get trapped behind closed drawers.
- Touch targets at least 44x44 on mobile.

## 12) Implementation Constraints
- Do not install npm packages.
- Do not modify unrelated business logic pages.
- Do not remove existing auth guards.
- Do not introduce TypeScript for this specific task unless file already uses it.
- Keep imports and naming clean and consistent.

## 13) Validation Checklist (Must Run)
After coding, run:
- npm run lint

Fix any lint issues introduced by your changes.

## 14) Required Final Report From AI (How It Was Built)
At the end, the AI must provide this exact report format:

1. Files changed
- List every file created/updated.

2. Architecture decisions
- Explain component structure and why it was chosen.

3. Navigation implementation
- Explain active matching logic and group expansion behavior.

4. Responsive behavior
- Explain desktop vs mobile behavior.

5. Accessibility checks
- Confirm aria attributes, keyboard flow, and focus visibility.

6. Logout/session handling
- Explain how logout works and where session data is shown.

7. Verification
- Show lint command result summary.

## 15) Definition of Done
Task is done only if:
- Both admin shells render header + sidebar.
- All specified links exist in navigation config.
- Active route highlighting works.
- Mobile drawer works with close controls.
- Role guards remain intact.
- Lint passes.
- Final report includes "How it was built" details.

## 16) Current Repo File Snapshots (Use These, Do Not Re-Request)
Use the exact current files below as source context for implementation. Do not ask for these files again.

### app/globals.css
```css
@import "tailwindcss";
@import "../styles/animations.css";

:root {
  --bg-page: #ffffff;
  --bg-surface: #f8f9fa;
  --bg-soft: #f3f3f3;
  --bg-hero-overlay: rgba(44, 46, 54, 0.55);

  --text-primary: #2c2e36;
  --text-secondary: #666666;
  --text-on-brand: #ffffff;
  --text-on-accent: #2c2e36;

  --brand-primary: #800000;
  --brand-primary-hover: #660000;
  --brand-primary-active: #920003;

  --accent-primary: #ffb400;
  --accent-primary-hover: #cc9000;
  --accent-soft: #fff0cc;

  --border-default: #dee2e6;
  --border-strong: #b7b7b7;

  --focus-ring: #ffb400;
  --focus-ring-offset: #2c2e36;

  --shadow-soft: 0 18px 38px rgba(44, 46, 54, 0.08);
  --shadow-card: 0 10px 30px rgba(36, 38, 45, 0.08);

  --radius-xs: 0.5rem;
  --radius-sm: 0.75rem;
  --radius-md: 1rem;
  --radius-lg: 1.4rem;
  --radius-xl: 1.9rem;

  --max-content-width: 1160px;
}

* {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  min-height: 100vh;
  font-family: var(--font-body), Arial, Helvetica, sans-serif;
  color: var(--text-primary);
  background:
    radial-gradient(circle at 0% 0%, rgba(255, 180, 0, 0.08), transparent 40%),
    radial-gradient(circle at 100% 0%, rgba(128, 0, 0, 0.07), transparent 45%),
    var(--bg-page);
  line-height: 1.6;
  text-rendering: optimizeLegibility;
}

a {
  color: inherit;
  text-decoration: none;
}

img,
svg {
  display: block;
  max-width: 100%;
}

:focus-visible {
  outline: 3px solid var(--focus-ring);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### config/roles.js
```js~
export const ROLES = {
  SUPER_ADMIN: "super_admin",
  PROGRAM_COORDINATOR: "program_coordinator",
};

export const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.PROGRAM_COORDINATOR];

export const ROLE_REDIRECTS = {
  [ROLES.SUPER_ADMIN]: "/super-admin",
  [ROLES.PROGRAM_COORDINATOR]: "/admin",
};
```

### config/navigation.js
```js
export function navigationPlaceholder() {
  return null;
}
```

### app/(admin)/layout.jsx
```jsx
import { requireAdminRole } from "../../lib/auth/requireRole";
import { ROLES } from "../../config/roles";

export default async function Layout({ children }) {
  await requireAdminRole([ROLES.PROGRAM_COORDINATOR]);

  return <>{children}</>;
}
```

### app/(super-admin)/layout.jsx
```jsx
import { requireAdminRole } from "../../lib/auth/requireRole";
import { ROLES } from "../../config/roles";

export default async function Layout({ children }) {
  await requireAdminRole([ROLES.SUPER_ADMIN]);

  return <>{children}</>;
}
```

### lib/auth/requireRole.js
```js
import { redirect } from "next/navigation";
import { getSession } from "./sessionGuard";
import { ADMIN_ROLES } from "../../config/roles";

export async function requireAdminRole(allowedRoles = ADMIN_ROLES) {
  const session = await getSession();

  if (!session) redirect("/login");
  if (!allowedRoles.includes(session.role)) redirect("/login");

  return session;
}
```

If the implementation still requires additional files, proceed with best-effort using existing project conventions and do not block waiting for extra context.
