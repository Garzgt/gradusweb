// Deletes 2 old test/sample Supabase Auth accounts:
//   - 2023313490@pampangastateu.edu.ph
//   - 2023309136@pampangastateu.edu.ph
//
// Both have real grade-posting history (grades.posted_by, grade_components.
// posted_by, grade_attendance_entries.created_by), but all three of those
// columns are nullable — so this clears the attribution to NULL instead of
// deleting the rows, which keeps every actual grade/attendance value fully
// intact for whichever students they belong to. Only classlist_import_logs
// (an audit trail, not real data) gets its rows deleted outright, since
// imported_by is NOT NULL there and can't just be cleared.
//
// Run from the project root: node delete_test_accounts.cjs

const fs = require('fs');
const path = require('path');

const envPath = path.join(process.cwd(), '.env.local');
if (!fs.existsSync(envPath)) {
  console.error('Could not find .env.local in the current directory — run this from the project root (c:\\Capstone\\Gradus\\Website\\Gradus).');
  process.exit(1);
}
const raw = fs.readFileSync(envPath, 'utf8');

const env = {};
for (const line of raw.split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const TARGET_EMAILS = [
  '2023313490@pampangastateu.edu.ph',
  '2023309136@pampangastateu.edu.ph',
];

import('@supabase/supabase-js').then(async ({ createClient }) => {
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

  const { data: authData, error: authErr } = await supabase.auth.admin.listUsers({ perPage: 200 });
  if (authErr) { console.error('Failed to list users:', authErr); process.exit(1); }

  const targets = authData.users.filter((u) => TARGET_EMAILS.includes(u.email));
  console.log(`Matched ${targets.length} of ${TARGET_EMAILS.length} target accounts.`);
  if (targets.length !== TARGET_EMAILS.length) {
    console.error('Not all target emails were found — aborting to avoid deleting the wrong thing.');
    process.exit(1);
  }

  for (const t of targets) {
    console.log(`\n--- Cleaning up ${t.email} (${t.id}) ---`);

    const { error: gradesErr } = await supabase.from('grades').update({ posted_by: null }).eq('posted_by', t.id);
    if (gradesErr) { console.error('  grades.posted_by clear failed:', gradesErr.message); continue; }
    console.log('  grades.posted_by cleared (grade values untouched)');

    const { error: componentsErr } = await supabase.from('grade_components').update({ posted_by: null }).eq('posted_by', t.id);
    if (componentsErr) { console.error('  grade_components.posted_by clear failed:', componentsErr.message); continue; }
    console.log('  grade_components.posted_by cleared (grade values untouched)');

    const { error: attendanceErr } = await supabase.from('grade_attendance_entries').update({ created_by: null }).eq('created_by', t.id);
    if (attendanceErr) { console.error('  grade_attendance_entries.created_by clear failed:', attendanceErr.message); continue; }
    console.log('  grade_attendance_entries.created_by cleared (attendance values untouched)');

    const { error: classlistErr } = await supabase.from('classlist_import_logs').delete().eq('imported_by', t.id);
    if (classlistErr) { console.error('  classlist_import_logs delete failed:', classlistErr.message); continue; }
    console.log('  classlist_import_logs rows removed (audit trail only)');

    const { error: tokenErr } = await supabase.from('password_reset_tokens').delete().eq('user_id', t.id);
    if (tokenErr) { console.error('  password_reset_tokens delete failed:', tokenErr.message); continue; }
    console.log('  password_reset_tokens rows removed');

    const { error: auditErr } = await supabase.from('admin_audit_logs').delete().eq('user_id', t.id);
    if (auditErr) { console.error('  admin_audit_logs delete failed:', auditErr.message); continue; }
    console.log('  admin_audit_logs rows removed');

    const { error: profileErr } = await supabase.from('profiles').delete().eq('user_id', t.id);
    if (profileErr) { console.error('  profiles delete failed:', profileErr.message); continue; }
    console.log('  profiles row removed');

    const { error: userErr } = await supabase.auth.admin.deleteUser(t.id);
    if (userErr) { console.error('  auth user delete failed:', userErr.message); continue; }
    console.log('  auth.users row removed');
  }

  console.log('\n--- Verification ---');
  const { data: after } = await supabase.auth.admin.listUsers({ perPage: 200 });
  const stillThere = after.users.filter((u) => TARGET_EMAILS.includes(u.email));
  console.log('Target accounts still present:', stillThere.length, '(expect 0)');
});
