(async () => {
  const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
  const ROOT = 'c:/Capstone/Gradus/Website/Gradus';
  const env = {};
  for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
  }
  const { createClient } = await import(pathToFileURL(require.resolve('@supabase/supabase-js', { paths: [ROOT] })).href);
  const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const chk = (l, r) => { if (r.error) { console.error('ERR', l, JSON.stringify(r.error)); process.exit(1); } return r.data; };

  const TERM = 'aba534bf-583b-40b8-a842-03e28edc933c'; // 2026-2027 S1 active
  const SCILAB = null;

  const venues = chk('v', await sb.from('venues').select('*'));
  const V = new Map(venues.map(v => [v.id, v]));
  const sci = venues.find(v => v.name === 'SCI LAB');
  const subjects = chk('s', await sb.from('subjects').select('id,subject_code,title,subject_type,delivery_pattern,required_venue_type,required_venue_subtype,lec_units,lab_units,program_id'));
  const S = new Map(subjects.map(s => [s.id, s]));
  const sections = chk('sec', await sb.from('sections').select('id,section_code,semester,term_id,blocked_days,year_level,program_id'));
  const SEC = new Map(sections.map(s => [s.id, s]));
  const teachers = chk('t', await sb.from('teachers').select('id,first_name,last_name'));
  const TE = new Map(teachers.map(t => [t.id, t]));
  const programs = chk('p', await sb.from('programs').select('id,code,name'));
  const P = new Map(programs.map(p => [p.id, p]));
  const tn = id => { const t = TE.get(id); return t ? `${t.first_name} ${t.last_name}` : '?'; };

  const ent = chk('e', await sb.from('schedule_entries').select('*').eq('term_id', TERM));
  console.log(`active-term entries: ${ent.length}`);

  console.log('\n=== SCI LAB venue record ===');
  console.log(JSON.stringify(sci, null, 1));

  console.log('\n=== venue_program_restrictions for SCI LAB (both terms) ===');
  const vpr = chk('vpr', await sb.from('venue_program_restrictions').select('*').eq('venue_id', sci.id));
  for (const r of vpr) console.log(`  term=${r.term_id === TERM ? 'ACTIVE-S1' : 'S2-2025'} program=${P.get(r.program_id) ? P.get(r.program_id).code : r.program_id} type=${r.restriction_type} allowed=${r.is_allowed}`);

  // the assignment
  const tsa = chk('tsa', await sb.from('teacher_subject_assignments').select('*').not('preferred_venue_id', 'is', null));
  const a = tsa[0];
  const subj = S.get(a.subject_id);
  console.log('\n=== THE ONLY PREFERRED-VENUE ASSIGNMENT ===');
  console.log(JSON.stringify({ ...a, teacher: tn(a.teacher_id), subject: subj.subject_code, subj_required: `${subj.required_venue_type}/${subj.required_venue_subtype}`, delivery: subj.delivery_pattern, pref: sci.name, pref_type: `${sci.venue_type}/${sci.venue_subtype}` }, null, 1));

  const mine = ent.filter(e => e.teacher_id === a.teacher_id && e.subject_id === a.subject_id).sort((x, y) => x.day_of_week - y.day_of_week || String(x.start_time).localeCompare(String(y.start_time)));
  console.log('\n=== ALL 4 SOCSCI 313 / Valdez ENTRIES (active term) ===');
  for (const e of mine) {
    console.log(`  day=${e.day_of_week} ${String(e.start_time).slice(0,5)}-${String(e.end_time).slice(0,5)} sec=${SEC.get(e.section_id).section_code} venue=${V.get(e.venue_id).name} ${e.venue_id === a.preferred_venue_id ? '<< HIT' : '<< MISS'} type=${e.session_type} dur=${e.duration_minutes}`);
  }

  // ALSO: any SOCSCI 313 entries taught by OTHER teachers
  const otherSame = ent.filter(e => e.subject_id === a.subject_id && e.teacher_id !== a.teacher_id);
  console.log(`\n=== SOCSCI 313 entries taught by OTHER teachers (pref does not apply): ${otherSame.length} ===`);
  for (const e of otherSame) console.log(`  day=${e.day_of_week} ${String(e.start_time).slice(0,5)}-${String(e.end_time).slice(0,5)} sec=${SEC.get(e.section_id).section_code} teacher=${tn(e.teacher_id)} venue=${V.get(e.venue_id).name}`);

  // full SCI LAB weekly occupancy
  console.log('\n=== SCI LAB FULL WEEK OCCUPANCY (active term) ===');
  const sciEnt = ent.filter(e => e.venue_id === sci.id).sort((x, y) => x.day_of_week - y.day_of_week || String(x.start_time).localeCompare(String(y.start_time)));
  console.log(`total SCI LAB bookings: ${sciEnt.length}`);
  for (const e of sciEnt) {
    console.log(`  day=${e.day_of_week} ${String(e.start_time).slice(0,5)}-${String(e.end_time).slice(0,5)} ${S.get(e.subject_id).subject_code} / ${SEC.get(e.section_id).section_code} / ${tn(e.teacher_id)} / ${e.session_type}`);
  }

  // the miss, day 4
  const missEntry = mine.find(e => e.venue_id !== a.preferred_venue_id);
  const D = missEntry.day_of_week;
  console.log(`\n=== DAY ${D} DETAIL (the miss day) ===`);
  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const fmt = m => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
  const dayScil = sciEnt.filter(e => e.day_of_week === D);
  console.log('SCI LAB on that day:');
  for (const e of dayScil) console.log(`   ${String(e.start_time).slice(0,5)}-${String(e.end_time).slice(0,5)} ${S.get(e.subject_id).subject_code}/${SEC.get(e.section_id).section_code}/${tn(e.teacher_id)}`);

  const sec = SEC.get(missEntry.section_id);
  const secDay = ent.filter(e => e.section_id === missEntry.section_id && e.day_of_week === D).sort((x,y)=>String(x.start_time).localeCompare(String(y.start_time)));
  console.log(`\nSection ${sec.section_code} on day ${D}:`);
  for (const e of secDay) console.log(`   ${String(e.start_time).slice(0,5)}-${String(e.end_time).slice(0,5)} ${S.get(e.subject_id).subject_code} / ${tn(e.teacher_id)} / ${V.get(e.venue_id).name}${e.id===missEntry.id?'   <<< THE MISS':''}`);

  const tDay = ent.filter(e => e.teacher_id === a.teacher_id && e.day_of_week === D).sort((x,y)=>String(x.start_time).localeCompare(String(y.start_time)));
  console.log(`\nTeacher ${tn(a.teacher_id)} on day ${D}:`);
  for (const e of tDay) console.log(`   ${String(e.start_time).slice(0,5)}-${String(e.end_time).slice(0,5)} ${S.get(e.subject_id).subject_code} / ${SEC.get(e.section_id).section_code} / ${V.get(e.venue_id).name}${e.id===missEntry.id?'   <<< THE MISS':''}`);

  // Could the miss have been placed in SCI LAB at ANY day/time where section+teacher were both free AND scilab free?
  console.log('\n=== FEASIBILITY SCAN: any (day,time) where SCI LAB + section + teacher ALL free for the same duration? ===');
  const dur = missEntry.duration_minutes || (toMin(missEntry.end_time) - toMin(missEntry.start_time));
  console.log(`needed duration: ${dur} min`);
  const busy = (list, d, s, e) => list.some(x => x.day_of_week === d && x.id !== missEntry.id && toMin(x.start_time) < e && s < toMin(x.end_time));
  const secEnt = ent.filter(e => e.section_id === missEntry.section_id);
  const teaEnt = ent.filter(e => e.teacher_id === a.teacher_id);
  const blocked = new Set(sec.blocked_days || []);
  const opts = [];
  for (let d = 1; d <= 6; d++) {
    if (blocked.has(d)) continue;
    for (let s = 7 * 60; s + dur <= 19 * 60; s += 30) {
      const e2 = s + dur;
      if (busy(sciEnt, d, s, e2)) continue;
      if (busy(secEnt, d, s, e2)) continue;
      if (busy(teaEnt, d, s, e2)) continue;
      opts.push(`day=${d} ${fmt(s)}-${fmt(e2)}`);
    }
  }
  console.log(`free-for-all-three slots found: ${opts.length}`);
  console.log(opts.join('\n'));

  // same-day-only variant (keeping day 4, which is what a venue-swap rescue would do)
  const sameDay = opts.filter(o => o.startsWith(`day=${D} `));
  console.log(`\nof those, ON THE SAME DAY (${D}): ${sameDay.length} -> ${sameDay.join(', ')}`);

  // Also: was the miss's exact slot free in SCI LAB if we consider ONLY the entry's own window?
  console.log(`\nMiss slot ${String(missEntry.start_time).slice(0,5)}-${String(missEntry.end_time).slice(0,5)} day ${D}: SCI LAB conflicting bookings =`,
    dayScil.filter(o => toMin(o.start_time) < toMin(missEntry.end_time) && toMin(missEntry.start_time) < toMin(o.end_time)).map(o=>`${S.get(o.subject_id).subject_code}/${SEC.get(o.section_id).section_code} ${String(o.start_time).slice(0,5)}-${String(o.end_time).slice(0,5)}`));

  // ---- BONUS: broader soft-preference health check across BOTH terms ----
  console.log('\n\n=== BONUS: how often does each venue get used, both terms (context for scarcity) ===');
  const all = chk('all', await sb.from('schedule_entries').select('term_id,venue_id'));
  const cnt = {};
  for (const e of all) { const k = `${e.term_id === TERM ? 'S1-active' : 'S2-2025'} | ${V.get(e.venue_id) ? V.get(e.venue_id).name : '?'}`; cnt[k] = (cnt[k]||0)+1; }
  for (const k of Object.keys(cnt).sort()) console.log(`  ${k}: ${cnt[k]}`);
})();
