// Deletes 4 orphaned Supabase Auth accounts (not linked to any teacher or
// student record) — confirmed via live query to have no grades/attendance/
// notifications/classlist history, only a single admin_audit_logs signup
// entry each, which is deleted first to satisfy its non-cascading FK.
//
// Run from the project root: node delete_orphan_accounts.cjs
//
// Targets (matched by email, not hardcoded UID, so this stays correct even
// if IDs ever change):
//   - 2023313490@pampangastateu.edu.ph  (Alvin Herrera's real PSU account — unlinked)
//   - 2023309136@pampangastateu.edu.ph  (Faith Sitchon's real PSU account — unlinked, banned)
//   - garzflyffdummy1@gmail.com          (dummy test account)
//   - garzflyffdummy2@gmail.com          (dummy test account — banned)
//
// Deliberately NOT included: nochesky07@gmail.com and nochesky711@gmail.com
// (the user's own super-admin accounts).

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
  'garzflyffdummy1@gmail.com',
  'garzflyffdummy2@gmail.com',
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
    console.log(`\n--- Deleting ${t.email} (${t.id}) ---`);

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
  console.log('Total auth.users now:', after.users.length);
});
