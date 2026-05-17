# Gradus — Super Admin Side Handoff

> Hand this document to a new Claude session. It has everything needed to build the super admin side without re-reading the teacher side code.

---

## 1. Project Overview

**GRADUS** is a capstone desktop app for **Pampanga State University (PSU) Sto. Tomas Campus** — an academic governance platform that replaces manual spreadsheet grading.

- **Working directory:** `c:\Capstone\Gradus\Desktop\Gradus`
- **Rules directory:** `c:\Capstone\Gradus\Desktop\Gradus\Rules\`
- **Web project (super admin is here):** `c:\Capstone\Gradus\gradusweb\`

The **Desktop app** = Teacher grading workflow (already built).  
The **Web app** = Super Admin portal (what you're building now).

---

## 2. Tech Stack

### Desktop (already built — teacher side)
- Electron + React + JSX
- CSS Modules (NO Tailwind, NO styled-components)
- Supabase JS client (`@/config/supabase`)
- Vite bundler
- Color: navy `#1e3a8a` primary, `#f4f6f9` page background, `#ffffff` cards

### Web (super admin — what you're building)
- Next.js (App Router) — located at `c:\Capstone\Gradus\gradusweb\`
- The web app already has some scaffolding/structure — **read it before building**
- Same Supabase project/database as the desktop app
- Check `c:\Capstone\Gradus\gradusweb\` for existing files, routes, and conventions before writing anything new

---

## 3. Database (Supabase)

**All tables are shared** between the desktop teacher app and the super admin web app. The SQL schema is at:
```
Rules/FinalDatabase/GradusTableStructure.sql
```
> Do NOT run this file — it's reference only. Use Supabase dashboard or drop queries.

### Key Tables for Super Admin

| Table | Purpose |
|---|---|
| `profiles` | All users. `app_role` = `'teacher'` \| `'super_admin'` \| `'student'` |
| `teachers` | Teacher records linked to `profiles.user_id` |
| `academic_terms` | School years/semesters. `is_active` = current term, `is_locked` = frozen |
| `programs` | BSIT, BSBA, BEED, BSHM |
| `subjects` | Linked to `curriculum_versions` and `programs` |
| `sections` | Per term/program/year_level — e.g. "BSIT-3A" |
| `class_offerings` | Links teacher + subject + section + term. Created by teacher on first import |
| `class_students` | Student enrollments in a class offering (`is_active` = not dropped) |
| `grades` | Final computed grades. `status` = `'draft'` \| `'posted'` \| `'approved'` \| `'rejected'` |
| `grade_components` | Midterm/final component scores. Same `status` enum |
| `grade_sheet_settings` | Grading weights + lock state per class offering |
| `notifications` | In-app notifications sent to teachers or admins |
| `teacher_subject_assignments` | (may exist) — links teachers to subjects per term |
| `admin_audit_logs` | All admin actions logged here |

### `grades` table columns (critical for grade review)
```sql
id, class_offering_id, student_id,
midterm_grade text,        -- e.g. "82.50" or "DRP"
final_term_grade text,     -- e.g. "79.00" or "FA"
midterm_points numeric,
final_term_points numeric,
final_points numeric,      -- ROUND(mid*0.5 + fin*0.5, 0)
equivalent_grade numeric,  -- e.g. 2.00 (from transmutation table)
remarks text,              -- 'PASSED' | 'FAILED' | 'DROPPED' | 'INC'
status grade_status,       -- 'draft' | 'posted' | 'approved' | 'rejected'
posted_at, posted_by,
created_at, updated_at
```

### `grade_components` status flow
```
draft → posted (by teacher) → approved / rejected (by admin)
```

---

## 4. What the Teacher Side Already Does

The desktop app teacher workflow (all complete):

1. **My Classes** — accordion shows all subjects → click section → enter workspace
2. **Roster** (`OfficialRosterPage`) — import classlist from PSU portal Excel, add/remove students
3. **Attendance** (`AttendancePage`) — encode P/L/A per meeting date, midterm/final summary
4. **Gradebook** (`GradebookPage`) — 6 sub-tabs:
   - Settings — configure weights (attendance, quizzes, activities, recitation, lab, exam)
   - Scores — encode raw scores per student per component
   - Midterm — computed midterm grade per student
   - Final Term — computed final term grade
   - Final Grade — midterm×0.5 + final×0.5, transmuted equivalent, PASSED/FAILED/DROPPED
   - SOG — Summary of Grades export to Excel
5. **Grade Posting** (`GradePostingPage`) — teacher reviews final grades then clicks "Post Grades"
   - Sets `grade_components.status = 'posted'` for both periods
   - Upserts records into `grades` table with `status = 'posted'`
6. **Submission Center** (`SubmissionCenterPage`) — readiness checklist + export grade sheet Excel

### Grade Formula (do not change)
```
transmuted = (raw / max) * 50 + 50
term_grade = Σ(component_transmuted * weight/100)
final_points = ROUND(midterm * 0.5 + final * 0.5, 0)
equivalent = VLOOKUP(final_points, grade_equivalents)  -- 99→1.00, 98→1.25, ..., 74→3.00, 73→5.00
remarks = equivalent >= 5.00 ? 'FAILED' : 'PASSED'
```
Attendance ≤ 40% → DRP (midterm) or FA (final).

---

## 5. What to Build — Super Admin Side

### Priority Order

#### A. Grade Review (build first — direct continuation of teacher posting)
This is the core admin workflow. Teachers post grades → admin reviews → approve or reject.

**Pages needed:**
- **Grade Review Dashboard** — list all class offerings with posted grades, filterable by term/program/section
- **Grade Review Detail** — for a specific class offering, show all students' grades (midterm, final, equivalent, remarks), with Approve / Reject buttons
- **Reject flow** — admin provides a reason → teacher gets notified → teacher can re-edit and re-post

**DB operations:**
```js
// Approve
supabase.from('grades')
  .update({ status: 'approved', approved_at: now, approved_by: adminUserId })
  .eq('class_offering_id', classOfferingId)

// Reject
supabase.from('grades')
  .update({ status: 'rejected', rejected_at: now, rejected_by: adminUserId, rejection_reason: reason })
  .eq('class_offering_id', classOfferingId)

// Notify teacher after action
supabase.from('notifications').insert({
  recipient_user_id: teacherUserId,
  notification_type: 'grade_approval',
  title: 'Grades Approved' | 'Grades Returned',
  message: '...',
})
```

---

#### B. Term Management
- View all academic terms (list)
- Create new term (school_year, semester, start_date, end_date)
- Set active term (only one can be `is_active = true` at a time)
- Lock term (`is_locked = true`) — freezes all grading for that term

---

#### C. Teacher & Subject Assignment Management
- List all teachers
- Assign teacher to subject+section+term (creates `teacher_subject_assignments` or similar)
- View what each teacher is assigned to this term

---

#### D. Subject & Curriculum Management
- List/create/edit subjects per program and curriculum version
- Manage `sections` per term (create sections like BSIT-3A for a given term/year)

---

#### E. Reports
- Grade summary per program/year/section
- Passing/failing statistics
- Section-level SOG (Summary of Grades) across all teachers

---

## 6. Code Conventions (match the desktop exactly)

### File structure pattern
```
src/features/FeatureName/
  FeatureNamePage.jsx        ← main page component
  FeatureNamePage.module.css ← CSS Module
  components/
    SomeComponent.jsx
    SomeComponent.module.css
  services/
    featureNameService.js    ← all Supabase calls here
```

### CSS Modules rules
- NO Tailwind, NO inline styles except one-off dynamic values
- Navy primary: `#1e3a8a` (buttons, active tabs, badges)
- Page bg: `#f4f6f9`
- Card bg: `#ffffff`, border: `1px solid #e5e9ef`, border-radius: `10px`
- Green success: `#15803d` / `#f0fdf4` / `#bbf7d0`
- Red danger: `#b91c1c` / `#fef2f2` / `#fecaca`
- Skeleton shimmer animation for loading states

### Service pattern
```js
// services/gradeReviewService.js
import { supabase } from '@/config/supabase'  // or wherever supabase is in the web app

export async function fetchPostedGrades(termId) {
  const { data, error } = await supabase
    .from('grades')
    .select(`
      id,
      status,
      class_offering_id,
      class_offerings (
        sections ( section_code ),
        subjects ( subject_code, title ),
        teachers ( profiles ( full_name ) )
      )
    `)
    .eq('status', 'posted')
  if (error) throw error
  return data ?? []
}
```

### Component pattern
```jsx
export default function GradeReviewPage() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchPostedGrades(termId)
      .then(d => { if (!cancelled) setData(d) })
      .catch(e => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [termId])
  // ...
}
```

---

## 7. Navigation Structure (Super Admin Web)

Suggested sidebar nav:
```
Dashboard          ← overview stats: pending reviews, active term, total teachers
Grade Review       ← list of posted grades awaiting approval
Term Management    ← create/set active term
Teachers           ← list, assign to subjects
Subjects           ← manage subjects/curriculum
Sections           ← manage sections per term
Reports            ← grade summaries, statistics
```

---

## 8. Auth / Role Check

```js
// Check admin role before rendering any admin page
const { data: profile } = await supabase
  .from('profiles')
  .select('app_role')
  .eq('user_id', session.user.id)
  .single()

if (profile.app_role !== 'super_admin') redirect('/unauthorized')
```

The `profiles.app_role` column uses a Postgres USER-DEFINED enum with values including `'super_admin'` and `'teacher'`.

---

## 9. Before You Start — Read These Files

1. `c:\Capstone\Gradus\gradusweb\` — read the existing web app structure first
2. `Rules/FinalDatabase/GradusTableStructure.sql` — full DB schema reference
3. `Rules/Desktop/teacher/Color-Scheme.md` — color tokens
4. `Rules/Desktop/FolderStructure/GRADUS-Teacher-Desktop-Full-Structure.md` — folder conventions

---

## 10. Key Decisions Already Made

- `grades.status` and `grade_components.status` use a Postgres `grade_status` enum: `'draft'` → `'posted'` → `'approved'`/`'rejected'`
- Class offering is created lazily — when teacher first imports a classlist OR when they click a section chip (via `ensureClassOffering`)
- A teacher sees only their own class offerings; admin sees all
- `fetchClassOffering(teacherId, subjectId, termId)` is the teacher-side query — admin queries won't filter by `teacher_id`
- Notifications table is already in the DB — use it to notify teachers of approval/rejection
- The `grades` table has no UNIQUE constraint on `(class_offering_id, student_id)` — the teacher-side code handles this by fetching existing IDs first
- Grade locking (`grade_sheet_settings.is_locked`) is done by the teacher, not admin

---

## 11. Start Here

**First task:** Build the **Grade Review** feature in the web app:
1. A list page showing all class offerings that have `grades.status = 'posted'`, grouped by term/program
2. A detail page showing each student's grades for that class offering
3. Approve button (bulk approve all students in the offering)
4. Reject button (with reason text field) that resets status to `'draft'` and creates a notification for the teacher
