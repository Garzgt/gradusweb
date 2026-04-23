# GRADUS Super Admin — Academic Terms Feature Handoff

Copy this entire document and give it to the AI you are using to build Academic Terms.
Do not skip any section. Every rule here reflects what is already live in production code.

---

## 1. Project Snapshot

| Item | Value |
|------|-------|
| Framework | Next.js 16.x App Router (has breaking changes — read `node_modules/next/dist/docs/` before writing any routing code) |
| Language | `.jsx` and `.js` only — no TypeScript |
| Styling | CSS Modules only — one `.module.css` per component file |
| Database | Supabase (Postgres). Server-side queries use `supabaseAdmin` from `lib/supabaseAdmin.js` |
| React | React 19 (Server Components are the default; add `"use client"` only when you need state/effects) |
| No new packages | Do not install anything. Use what is already in `package.json`. |

---

## 2. File Location

The Academic Terms page lives at:

```
app/(super-admin)/super-admin/academic-terms/page.jsx
```

This is already wired in the sidebar via `config/navigation.js`.
The layout guard at `app/(super-admin)/layout.jsx` handles auth — do not touch it.

For a multi-view feature (list + create + edit), use nested routes:

```
app/(super-admin)/super-admin/academic-terms/
  page.jsx                  ← redirect to /list
  list/
    page.jsx                ← server component, fetch all terms
    loading.jsx             ← skeleton (see section 8)
    loading.module.css
  create/
    page.jsx                ← client component with form
  [id]/
    edit/
      page.jsx              ← client component with form
```

---

## 3. Database Table — `academic_terms`

```sql
CREATE TABLE public.academic_terms (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_year text NOT NULL,                        -- e.g. "2024-2025"
  semester    smallint NOT NULL CHECK (semester IN (1, 2, 3)),
  start_date  date,
  end_date    date,
  is_active   boolean NOT NULL DEFAULT false,       -- only ONE can be true at a time
  is_locked   boolean NOT NULL DEFAULT false,       -- prevents grade edits when true
  created_by  uuid REFERENCES profiles(user_id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
```

**Business rules:**
- Only **one** term may have `is_active = true` at a time. Activating a term must deactivate all others in the same transaction.
- A **locked** term (`is_locked = true`) means grading is closed. Teachers cannot post new grades.
- `semester` values map to: `1 → "1st Semester"`, `2 → "2nd Semester"`, `3 → "Summer"`.
- `school_year` format is `"YYYY-YYYY"` (e.g. `"2024-2025"`).

---

## 4. Server-side Data Service

Create the service at:
`app/(super-admin)/super-admin/academic-terms/services/academicTermsService.js`

```js
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export const SEMESTER_LABEL = {
  1: "1st Semester",
  2: "2nd Semester",
  3: "Summer",
};

export async function getAllTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, start_date, end_date, is_active, is_locked, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createTerm(payload) {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function activateTerm(id) {
  // Step 1: deactivate all terms
  await supabaseAdmin
    .from("academic_terms")
    .update({ is_active: false })
    .neq("id", id);
  // Step 2: activate the target
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_active: true, is_locked: false })
    .eq("id", id);
  if (error) throw error;
}

export async function lockTerm(id) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: true })
    .eq("id", id);
  if (error) throw error;
}

export async function unlockTerm(id) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: false })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteTerm(id) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
```

Use **Server Actions** (`"use server"`) for mutating operations so the form submits without a client fetch.

---

## 5. Exact Color Scheme

These are the actual hex values used in the live super-admin UI. Do not invent new colors.

### Content area background
```css
background: #f1f3fa;  /* page surface behind cards */
```

### White card
```css
background: #ffffff;
border: 1px solid #e4eaf2;
border-radius: 10px;
box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
```

### Text
```css
color: #1e2f45;   /* headings, primary text */
color: #6b7d94;   /* body / description text */
color: #9aabbc;   /* labels, hints, muted text */
color: #b0bfcc;   /* very muted / sub text */
```

### Status badge colors

| Status | Background | Border | Text |
|--------|-----------|--------|------|
| Active (green) | `#f0fdf4` | `#bbf7d0` | `#15803d` |
| Locked (amber) | `#fff7ed` | `#fde8c0` | `#b45309` |
| Inactive (red) | `#fef3f2` | `#fcd6d3` | `#c0392b` |
| Draft / neutral | `#f8fafc` | `#e4eaf2` | `#6b7d94` |

### Icon wrap colors (inside cards)

| Accent | Background | Border | Icon color |
|--------|-----------|--------|------------|
| Blue | `#eff6ff` | `#d0e4f7` | `#4a87d0` |
| Amber | `#fff7ed` | `#fde8c0` | `#d97706` |
| Green | `#f0fdf4` | `#bbf7d0` | `#16a34a` |
| Red | `#fef2f2` | `#fcd5d5` | `#dc2626` |

### Header (do not modify)
```css
background: linear-gradient(110deg, #7d1e0c 0%, #661508 55%, #731a0c 100%);
```

### Sidebar (do not modify)
```css
background: #202736;
border-right: 1px solid #28334a;
```

### Interactive buttons
```css
/* Primary action button */
background: #1c3356;
color: #ffffff;
border-radius: 8px;
padding: 8px 16px;
font-size: 0.82rem;
font-weight: 600;
transition: background 80ms ease;

/* Hover */
background: #1f3a60;

/* Danger button */
background: #fef2f2;
border: 1px solid #fcd5d5;
color: #dc2626;
```

---

## 6. Spacing & Sizing Rules

Follow these values exactly — they match the live dashboard spacing.

| Token | Value | Used for |
|-------|-------|---------|
| Page gap | `10px` | `gap` between top-level sections |
| Card padding | `14px 14px 12px` | Inside white cards |
| Card gap | `10px` | `gap` inside card grids |
| Card border-radius | `10px` | All white cards |
| Icon wrap size | `34×34px` | KPI card icons |
| Icon wrap radius | `8px` | KPI icon containers |
| Badge radius | `100px` | Status pill badges |
| Badge padding | `4px 10px` | Status pill badges |
| Body text | `0.875rem` | Normal body text |
| Label text | `11px–11.5px` | Uppercase section labels |
| Card heading | `0.9rem` | Card `<h2>` elements |
| Transition | `80ms ease` | All hover/active state transitions |

---

## 7. Typography Rules

```css
/* Card section heading (e.g. "Academic Terms") */
font-size: 0.9rem;
font-weight: 700;
color: #1e2f45;
margin: 0 0 14px 0;

/* Table or list label */
font-size: 11px;
font-weight: 600;
text-transform: uppercase;
letter-spacing: 0.07em;
color: #9aabbc;

/* Body / description */
font-size: 0.875rem;
color: #6b7d94;
line-height: 1.55;

/* Value / number */
font-size: 1.4rem;
font-weight: 700;
color: #1e2f45;
```

---

## 8. Skeleton Loading (REQUIRED)

Every page that fetches server data MUST have a `loading.jsx` file next to it.
Next.js App Router automatically shows the skeleton the instant the user clicks a link — this is what makes navigation feel instant.

### How to create a skeleton

1. Create `loading.jsx` and `loading.module.css` in the same folder as `page.jsx`.
2. The skeleton layout must **match** the real page layout (same number of rows/cards).
3. Use this exact shimmer animation:

```css
/* loading.module.css */
@keyframes shimmer {
  0%   { background-position: -600px 0; }
  100% { background-position:  600px 0; }
}

.shimmer {
  background: linear-gradient(
    90deg,
    #eaecf0 25%,
    #f4f5f7 50%,
    #eaecf0 75%
  );
  background-size: 1200px 100%;
  animation: shimmer 1.4s ease-in-out infinite;
  border-radius: 10px;
}
```

### Academic Terms skeleton example

```jsx
// loading.jsx
import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.page}>
      {/* Toolbar row (search + add button) */}
      <div className={styles.toolbar}>
        <div className={`${styles.shimmer} ${styles.searchBar}`} />
        <div className={`${styles.shimmer} ${styles.addButton}`} />
      </div>
      {/* Term cards */}
      {[1, 2, 3].map((i) => (
        <div key={i} className={`${styles.shimmer} ${styles.termCard}`} />
      ))}
    </div>
  );
}
```

```css
/* loading.module.css */
@keyframes shimmer { /* same as above */ }

.shimmer { /* same as above */ }

.page {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.toolbar {
  display: flex;
  gap: 10px;
  align-items: center;
}

.searchBar {
  height: 36px;
  flex: 1;
  border-radius: 8px;
}

.addButton {
  height: 36px;
  width: 130px;
  border-radius: 8px;
}

.termCard {
  height: 90px;
  width: 100%;
  border-radius: 10px;
}
```

---

## 9. Term Card UI Pattern

Each academic term should render as a horizontal card row. Follow this layout:

```
┌──────────────────────────────────────────────────────────────────┐
│  [Icon]  2024-2025 — 1st Semester          [Active] [Locked]      │
│          Jun 1, 2024 – Oct 31, 2024                               │
│                                  [Activate] [Lock/Unlock] [Delete]│
└──────────────────────────────────────────────────────────────────┘
```

**Card structure (JSX pattern):**
```jsx
<div className={styles.termCard}>
  <div className={styles.termLeft}>
    <span className={styles.termIcon}><CalendarIcon /></span>
    <div className={styles.termBody}>
      <span className={styles.termTitle}>
        {term.school_year} — {SEMESTER_LABEL[term.semester]}
      </span>
      <span className={styles.termDates}>
        {formatDate(term.start_date)} – {formatDate(term.end_date)}
      </span>
    </div>
  </div>
  <div className={styles.termRight}>
    {/* Status badges */}
    {term.is_active && <span className={`${styles.badge} ${styles.badgeActive}`}>Active</span>}
    {term.is_locked && <span className={`${styles.badge} ${styles.badgeLocked}`}>Locked</span>}
    {!term.is_active && !term.is_locked && (
      <span className={`${styles.badge} ${styles.badgeInactive}`}>Inactive</span>
    )}
    {/* Action buttons */}
    <div className={styles.termActions}>
      {!term.is_active && <button className={styles.btnActivate}>Activate</button>}
      {term.is_active && !term.is_locked && <button className={styles.btnLock}>Lock</button>}
      {term.is_active && term.is_locked && <button className={styles.btnUnlock}>Unlock</button>}
      <button className={styles.btnDelete}>Delete</button>
    </div>
  </div>
</div>
```

**Card CSS:**
```css
.termCard {
  background: #ffffff;
  border: 1px solid #e4eaf2;
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
  transition: box-shadow 80ms ease;
}

.termCard:hover {
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
}

/* Active term: green left border accent */
.termCard.isActive {
  border-left: 4px solid #16a34a;
}

/* Locked: amber left border */
.termCard.isLocked {
  border-left: 4px solid #d97706;
}
```

---

## 10. "Create Term" Form UX

- Use a **modal dialog** or an **inline form panel** — avoid full-page navigation for create.
- Fields required: `school_year` (text), `semester` (select: 1/2/3), `start_date` (date), `end_date` (date).
- Validate `end_date > start_date` client-side before submitting.
- `school_year` must match pattern `YYYY-YYYY` where the second year = first year + 1.
- After successful creation, revalidate the list using Next.js `revalidatePath("/super-admin/academic-terms")`.
- Show inline field errors below each input in red (`#c0392b`), not as alerts.
- Disable the submit button while the Server Action is running.

**Input field style:**
```css
.input {
  width: 100%;
  height: 36px;
  border: 1px solid #d0d8e4;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 0.875rem;
  color: #1e2f45;
  background: #ffffff;
  outline: none;
  transition: border-color 80ms ease, box-shadow 80ms ease;
}

.input:focus {
  border-color: #4a87d0;
  box-shadow: 0 0 0 3px rgba(74, 135, 208, 0.15);
}

.input.error {
  border-color: #dc2626;
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
}

.fieldError {
  font-size: 12px;
  color: #c0392b;
  margin-top: 4px;
}
```

---

## 11. UX Interaction States

| Action | UX behavior |
|--------|------------|
| Click "Activate" | Show confirmation dialog first ("Activate this term? All other terms will be deactivated.") → on confirm, call Server Action → revalidate list → show success toast/banner |
| Click "Lock" | Show confirmation ("Lock this term? Grading will be closed for teachers.") → call Server Action → revalidate |
| Click "Unlock" | Immediate — no confirmation needed, it's a reversible action |
| Click "Delete" | Show confirmation ("Delete this term? This cannot be undone.") with red confirm button → call Server Action |
| Form submit | Disable button + show spinner inside button while pending → on success: close form, refresh list → on error: show inline error |
| Empty state (no terms) | Show centered empty state card with icon, "No academic terms yet." heading, and "Create First Term" button |

---

## 12. Confirmation Dialog Pattern

Do not use `window.confirm()`. Build a small modal. Follow this CSS approach:

```jsx
{showConfirm && (
  <div className={styles.dialogOverlay}>
    <div className={styles.dialog}>
      <h3 className={styles.dialogTitle}>Activate this term?</h3>
      <p className={styles.dialogBody}>
        All other terms will be deactivated immediately.
      </p>
      <div className={styles.dialogActions}>
        <button className={styles.btnCancel} onClick={() => setShowConfirm(false)}>
          Cancel
        </button>
        <button className={styles.btnConfirm} onClick={handleConfirm}>
          Confirm
        </button>
      </div>
    </div>
  </div>
)}
```

```css
.dialogOverlay {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 22, 0.55);
  display: grid;
  place-items: center;
  z-index: 200;
}

.dialog {
  background: #ffffff;
  border-radius: 12px;
  padding: 24px;
  width: min(420px, 90vw);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
}

.dialogTitle {
  font-size: 1rem;
  font-weight: 700;
  color: #1e2f45;
  margin: 0 0 8px 0;
}

.dialogBody {
  font-size: 0.875rem;
  color: #6b7d94;
  margin: 0 0 20px 0;
  line-height: 1.55;
}

.dialogActions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
```

---

## 13. Toast / Feedback Notification

After a mutating action completes, show a brief success or error banner at the top of the content area (not a browser alert). It should:
- Auto-dismiss after 3 seconds
- Show green background for success: `background: #f0fdf4; border: 1px solid #bbf7d0; color: #15803d`
- Show red background for error: `background: #fef2f2; border: 1px solid #fcd6d3; color: #c0392b`
- Have `border-radius: 8px` and `padding: 12px 16px`

---

## 14. Page Structure (Full Layout)

The content area inside the shell already has `padding: 12px 20px 12px 12px` and `background: #f1f3fa`.
Your page renders inside `{children}` of the shell — do not add extra wrapper padding.

```
page content
├── page heading row (title + "Add Term" button)
├── [toast/feedback banner — conditional]
├── [terms list]
│   ├── termCard (active term, green border)
│   ├── termCard (locked)
│   └── termCard (inactive)
└── [empty state — when no terms exist]
```

Page-level gap between sections: **`10px`**.

Page heading style:
```css
.pageHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.pageTitle {
  font-size: 1.1rem;
  font-weight: 700;
  color: #1e2f45;
  margin: 0;
}

.pageSubtitle {
  font-size: 0.82rem;
  color: #9aabbc;
  margin: 2px 0 0 0;
}
```

---

## 15. Rules — What NOT To Do

1. **Do not use `window.confirm()`** — build a proper modal (see section 12).
2. **Do not add Tailwind classes** — CSS Modules only.
3. **Do not add new npm packages** — use only what is already installed.
4. **Do not modify the layout file** (`app/(super-admin)/layout.jsx`) or the shell components.
5. **Do not modify the sidebar** (`components/layout/SuperAdminSidebar.jsx`) or navigation config.
6. **Do not skip `loading.jsx`** — every async page.jsx must have one.
7. **Do not use `window.alert()` or `window.prompt()`** for any user interaction.
8. **Do not hardcode colors** outside of the palette in section 5.
9. **Do not use inline styles** except for dynamic values (e.g. a progress bar width set by JS).
10. **Do not fetch data on the client** for the initial load — use Server Components + `supabaseAdmin`.
11. **Do not put `"use client"` on the list page** — it is a Server Component. Only form/interactive components need it.
12. **Do not activate a term without deactivating all others** — there must only ever be one active term.

---

## 16. Supabase Client Rules

- **Server Components and Server Actions**: use `supabaseAdmin` from `lib/supabaseAdmin.js`
- **Client Components** (if needed for optimistic UI): use the public Supabase client from `lib/supabaseClient.js` — never expose the service role key to the client
- Supabase JS does **not** support subqueries. If you need data from a related table, fetch IDs first, then use `.in()`
- Always destructure `{ data, error }` and throw or handle `error` before using `data`
- Use `.maybeSingle()` when expecting zero or one row; `.single()` only when a row is guaranteed

---

## 17. Server Actions Pattern

```js
// actions/termActions.js
"use server";

import { revalidatePath } from "next/cache";
import { activateTerm } from "../services/academicTermsService";

export async function activateTermAction(id) {
  try {
    await activateTerm(id);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[activateTerm]", err);
    return { success: false, message: err.message };
  }
}
```

Call from a Client Component button:
```js
const result = await activateTermAction(term.id);
if (result.success) { /* show success toast */ }
else { /* show error message */ }
```

---

## 18. Date Formatting Helper

```js
export function formatTermDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
```

---

## 19. Responsive Breakpoints

| Breakpoint | What changes |
|-----------|-------------|
| `max-width: 900px` | Term card action buttons wrap below term info |
| `max-width: 640px` | Single column layout; dates hide |
| `max-width: 479px` | Badge text shortens |

Minimum touch target for any button: **44×44px** on mobile.

---

## 20. Empty State Component (when no terms exist)

```jsx
<div className={styles.emptyState}>
  <span className={styles.emptyIcon}><CalendarIcon /></span>
  <h2 className={styles.emptyTitle}>No academic terms yet</h2>
  <p className={styles.emptyBody}>
    Create a term to unlock scheduling, enrollment, and grading workflows.
  </p>
  <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
    Create First Term
  </button>
</div>
```

```css
.emptyState {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 60px 24px;
  background: #ffffff;
  border: 1px solid #e4eaf2;
  border-radius: 10px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}

.emptyIcon {
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: #eff6ff;
  border: 1px solid #d0e4f7;
  color: #4a87d0;
  margin-bottom: 16px;
}

.emptyTitle {
  font-size: 1rem;
  font-weight: 700;
  color: #1e2f45;
  margin: 0 0 8px 0;
}

.emptyBody {
  font-size: 0.875rem;
  color: #6b7d94;
  margin: 0 0 20px 0;
  max-width: 340px;
  line-height: 1.55;
}
```

---

*End of handoff document. This covers everything needed to build the Academic Terms feature with the correct design, database logic, and UX patterns matching the live super-admin interface.*
