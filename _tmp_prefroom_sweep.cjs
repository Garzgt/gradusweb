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

  const chk = (label, r) => { if (r.error) { console.error('QUERY ERROR', label, JSON.stringify(r.error)); process.exit(1); } return r.data; };

  // --- reference data ---
  const terms = chk('terms', await sb.from('academic_terms').select('id,school_year,semester,is_active'));
  const venues = chk('venues', await sb.from('venues').select('id,name,venue_type,venue_subtype,is_active'));
  const teachers = chk('teachers', await sb.from('teachers').select('id,first_name,last_name,max_teaching_days'));
  const subjects = chk('subjects', await sb.from('subjects').select('id,subject_code,title,subject_type,delivery_pattern,lec_units,lab_units,required_venue_type,required_venue_subtype,year_level,semester,program_id'));
  const sections = chk('sections', await sb.from('sections').select('id,section_code,year_level,program_id,term_id,semester'));
  const programs = chk('programs', await sb.from('programs').select('id,*'));

  const T = new Map(terms.map(t => [t.id, t]));
  const V = new Map(venues.map(v => [v.id, v]));
  const TE = new Map(teachers.map(t => [t.id, t]));
  const S = new Map(subjects.map(s => [s.id, s]));
  const SEC = new Map(sections.map(s => [s.id, s]));
  const P = new Map(programs.map(p => [p.id, p]));
  const pname = id => { const p = P.get(id); return p ? p.code : id; };
  const termLabel = id => { const t = T.get(id); return t ? `${t.school_year} S${t.semester}${t.is_active ? ' (ACTIVE)' : ''}` : `?${id}`; };
  const vname = id => { const v = V.get(id); return v ? v.name : (id ? `?${id}` : 'NULL'); };
  const tname = id => { const t = TE.get(id); return t ? `${t.first_name} ${t.last_name}` : `?${id}`; };

  // --- all TSA rows ---
  const tsaAll = chk('tsa', await sb.from('teacher_subject_assignments').select('*'));
  const tsaPref = tsaAll.filter(a => a.preferred_venue_id);
  console.log('=== STEP 1: teacher_subject_assignments with preferred_venue_id ===');
  console.log(`total TSA rows: ${tsaAll.length}`);
  console.log(`rows WITH preferred_venue_id: ${tsaPref.length}`);
  const byTerm = {};
  for (const a of tsaAll) { const k = termLabel(a.term_id); byTerm[k] = byTerm[k] || { total: 0, pref: 0 }; byTerm[k].total++; if (a.preferred_venue_id) byTerm[k].pref++; }
  console.log('by term:', JSON.stringify(byTerm, null, 2));

  // --- all schedule entries ---
  const allEntries = [];
  let from = 0;
  for (;;) {
    const r = chk('entries', await sb.from('schedule_entries').select('*').range(from, from + 999));
    allEntries.push(...r);
    if (r.length < 1000) break;
    from += 1000;
  }
  console.log(`\ntotal schedule_entries in DB: ${allEntries.length}`);
  const entByTerm = {};
  for (const e of allEntries) { const k = termLabel(e.term_id); entByTerm[k] = (entByTerm[k] || 0) + 1; }
  console.log('entries by term:', JSON.stringify(entByTerm, null, 2));
  const statuses = {};
  for (const e of allEntries) statuses[`${e.schedule_status}|manual=${e.is_manual}`] = (statuses[`${e.schedule_status}|manual=${e.is_manual}`] || 0) + 1;
  console.log('entry status breakdown:', JSON.stringify(statuses, null, 2));

  // index entries by term
  const entriesByTerm = new Map();
  for (const e of allEntries) {
    if (!entriesByTerm.has(e.term_id)) entriesByTerm.set(e.term_id, []);
    entriesByTerm.get(e.term_id).push(e);
  }

  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const overlaps = (a1, a2, b1, b2) => toMin(a1) < toMin(b2) && toMin(b1) < toMin(a2);

  console.log('\n\n=== STEP 2-4: per-assignment preferred-room satisfaction ===\n');

  const misses = [];
  let totalEntriesUnderPref = 0, totalHits = 0, totalMiss = 0;
  const assignmentRows = [];

  for (const a of tsaPref) {
    const subj = S.get(a.subject_id);
    const prefV = V.get(a.preferred_venue_id);
    const termEntries = entriesByTerm.get(a.term_id) || [];
    const mine = termEntries.filter(e => e.teacher_id === a.teacher_id && e.subject_id === a.subject_id);

    // type-match analysis
    const reqT = subj ? subj.required_venue_type : null;
    const reqST = subj ? subj.required_venue_subtype : null;
    const typeMatch = prefV && reqT ? (prefV.venue_type === reqT) : null;
    const subtypeMatch = prefV && reqST ? (prefV.venue_subtype === reqST) : null;

    const hits = mine.filter(e => e.venue_id === a.preferred_venue_id);
    const miss = mine.filter(e => e.venue_id !== a.preferred_venue_id);
    totalEntriesUnderPref += mine.length; totalHits += hits.length; totalMiss += miss.length;

    assignmentRows.push({
      teacher: tname(a.teacher_id),
      subject: subj ? subj.subject_code : '?',
      subject_name: subj ? subj.title : '?',
      program: pname(a.program_id),
      term: termLabel(a.term_id),
      pref_venue: prefV ? prefV.name : '?',
      pref_venue_type: prefV ? `${prefV.venue_type}/${prefV.venue_subtype}` : '?',
      pref_venue_active: prefV ? prefV.is_active : null,
      subj_required: `${reqT || 'null'}/${reqST || 'null'}`,
      subj_type: subj ? subj.subject_type : '?',
      delivery: subj ? subj.delivery_pattern : '?',
      lec_lab: subj ? `${subj.lec_units}/${subj.lab_units}` : '?',
      typeMatch, subtypeMatch,
      entries: mine.length, hits: hits.length, miss: miss.length,
      max_sections: a.max_sections,
    });

    for (const e of miss) {
      const sec = SEC.get(e.section_id);
      // occupancy of preferred venue at this exact day/time in this term
      const occ = termEntries.filter(o => o.venue_id === a.preferred_venue_id && o.day_of_week === e.day_of_week && o.id !== e.id && overlaps(e.start_time, e.end_time, o.start_time, o.end_time));
      misses.push({
        teacher: tname(a.teacher_id),
        subject: subj ? subj.subject_code : '?',
        term: termLabel(a.term_id),
        section: sec ? sec.section_code : `?${e.section_id}`,
        program: pname(e.program_id),
        day: e.day_of_week,
        time: `${String(e.start_time).slice(0, 5)}-${String(e.end_time).slice(0, 5)}`,
        session_type: e.session_type,
        got_venue: vname(e.venue_id),
        got_venue_type: V.get(e.venue_id) ? `${V.get(e.venue_id).venue_type}/${V.get(e.venue_id).venue_subtype}` : '?',
        pref_venue: prefV ? prefV.name : '?',
        pref_type: prefV ? `${prefV.venue_type}/${prefV.venue_subtype}` : '?',
        subj_required: `${reqT || 'null'}/${reqST || 'null'}`,
        typeMatch, subtypeMatch,
        pref_FREE: occ.length === 0,
        occupied_by: occ.map(o => {
          const os = S.get(o.subject_id), osec = SEC.get(o.section_id);
          return `${os ? os.subject_code : '?'} / ${osec ? osec.section_code : '?'} / ${tname(o.teacher_id)} / ${String(o.start_time).slice(0, 5)}-${String(o.end_time).slice(0, 5)} / ${o.session_type}`;
        }),
        is_manual: e.is_manual,
        status: e.schedule_status,
      });
    }
  }

  console.log('--- PER-ASSIGNMENT SUMMARY ---');
  for (const r of assignmentRows) console.log(JSON.stringify(r));

  console.log(`\n=== TOTALS ===`);
  console.log(`assignments with preferred_venue_id: ${tsaPref.length}`);
  console.log(`assignments with >=1 scheduled entry: ${assignmentRows.filter(r => r.entries > 0).length}`);
  console.log(`assignments with ZERO scheduled entries: ${assignmentRows.filter(r => r.entries === 0).length}`);
  console.log(`total entries under a preferred-venue assignment: ${totalEntriesUnderPref}`);
  console.log(`  HITS (in preferred venue): ${totalHits}`);
  console.log(`  MISSES: ${totalMiss}`);
  console.log(`satisfaction rate: ${totalEntriesUnderPref ? (100 * totalHits / totalEntriesUnderPref).toFixed(1) : 'n/a'}%`);
  const freeMiss = misses.filter(m => m.pref_FREE);
  console.log(`\nMISSES where preferred venue was FREE at that day/time: ${freeMiss.length}`);
  console.log(`MISSES where preferred venue was OCCUPIED: ${misses.length - freeMiss.length}`);

  console.log('\n--- ALL MISSES ---');
  for (const m of misses) console.log(JSON.stringify(m));

  console.log('\n--- FREE-AT-TIME MISSES (LOUD FLAG) ---');
  for (const m of freeMiss) console.log(JSON.stringify(m, null, 1));

  fs.writeFileSync(path.join(ROOT, '_tmp_prefroom_out.json'), JSON.stringify({ assignmentRows, misses }, null, 2));
})();
