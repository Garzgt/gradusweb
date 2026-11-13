import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const envText = readFileSync("c:/Capstone/Gradus/Website/Gradus/.env.local", "utf8");
const env = {};
for (const line of envText.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const idx = trimmed.indexOf("=");
  if (idx === -1) continue;
  const key = trimmed.slice(0, idx).trim();
  let val = trimmed.slice(idx + 1).trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1);
  }
  env[key] = val;
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const teacherId = "e574009f-0b20-4657-80fb-5c71d3d9591a";
const termId = "aba534bf-583b-40b8-a842-03e28edc933c";

const { data: entries, error } = await supabase
  .from("schedule_entries")
  .select("id, section_id, subject_id, duration_minutes, subjects(subject_code, credit_units)")
  .eq("teacher_id", teacherId)
  .eq("term_id", termId);

if (error) { console.error(error); process.exit(1); }

// Same dedup rule as getTeacherScheduledUnits (lib/scheduling/loadBalancer.js):
// count credit_units once per distinct (section_id, subject_id) pair.
const counted = new Set();
let totalUnits = 0;
let totalMinutes = 0;
console.log(`Total schedule_entries rows: ${entries.length}\n`);
for (const e of entries) {
  totalMinutes += e.duration_minutes ?? 0;
  const key = `${e.section_id}_${e.subject_id}`;
  if (counted.has(key)) {
    console.log(`  (dup, not counted again) ${e.subjects?.subject_code} section=${e.section_id}`);
    continue;
  }
  counted.add(key);
  totalUnits += Number(e.subjects?.credit_units ?? 0);
  console.log(`  counted: ${e.subjects?.subject_code} credit_units=${e.subjects?.credit_units} section=${e.section_id}`);
}
console.log(`\nManage modal's Units value (getTeacherScheduledUnits logic): ${totalUnits}`);
console.log(`Manage modal's Hours value (sum duration_minutes/60): ${(totalMinutes/60).toFixed(1)}`);
