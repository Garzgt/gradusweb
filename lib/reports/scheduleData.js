import { supabaseAdmin } from '../supabaseAdmin';

export const COLLEGE_MAP = {
  BSIT: 'COMPUTING STUDIES',
  BSBA: 'BUSINESS STUDIES',
  BSHM: 'HOSPITAL MANAGEMENT',
  BEED: 'EDUCATION',
};

export const SEMESTER_LABEL = { 1: 'First', 2: 'Second' };

export const VENUE_TYPE_LABEL = {
  lecture:   'Lecture Rooms',
  lab:       'Laboratory Rooms',
  open_area: 'Open Areas',
};

const ENTRY_SELECT = `
  id, section_id, day_of_week, start_time, end_time, session_type,
  subjects ( id, subject_code, title, lec_units, lab_units, credit_units, color_hex, subject_type ),
  teachers ( id, first_name, middle_name, last_name ),
  venues   ( id, name, venue_type )
`;

export async function getActiveTerm() {
  const { data, error } = await supabaseAdmin
    .from('academic_terms')
    .select('id, school_year, semester, is_summer')
    .eq('is_active', true)
    .in('semester', [1, 2])
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from('programs')
    .select('id, code, name')
    .order('code');
  if (error) throw error;
  return data ?? [];
}

// Lightweight list of every active section for the term, for the section
// picker in print-export — no department filter; narrowing happens client-side.
export async function getSectionsForPicker(termId) {
  if (!termId) return [];
  const { data, error } = await supabaseAdmin
    .from('sections')
    .select('id, section_code, year_level, program_id, programs(id, code, name)')
    .eq('term_id', termId)
    .eq('is_active', true)
    .order('year_level')
    .order('section_code');
  if (error) throw error;
  return data ?? [];
}

export async function getSectionScheduleDataByIds(sectionIds, termId) {
  if (!sectionIds || sectionIds.length === 0) return [];

  const { data: sections, error: secErr } = await supabaseAdmin
    .from('sections')
    .select('id, section_code, year_level, semester, programs(id, code, name)')
    .in('id', sectionIds)
    .eq('term_id', termId)
    .eq('is_active', true)
    .order('year_level')
    .order('section_code');
  if (secErr) throw secErr;
  if (!sections || sections.length === 0) return [];

  const { data: entries, error: entErr } = await supabaseAdmin
    .from('schedule_entries')
    .select(ENTRY_SELECT)
    .eq('term_id', termId)
    .in('section_id', sections.map((s) => s.id))
    .order('day_of_week')
    .order('start_time');
  if (entErr) throw entErr;

  const bySection = new Map(sections.map((s) => [s.id, { ...s, entries: [] }]));
  for (const e of entries ?? []) {
    bySection.get(e.section_id)?.entries.push(e);
  }
  return [...bySection.values()];
}

// Lightweight list of every active teacher, for the teacher picker in
// print-export — not term-scoped (teachers aren't a per-term entity).
export async function getTeachersForPicker() {
  const { data, error } = await supabaseAdmin
    .from('teachers')
    .select('id, first_name, middle_name, last_name, employee_no, department_tags')
    .eq('is_active', true)
    .order('last_name')
    .order('first_name');
  if (error) throw error;
  return data ?? [];
}

export async function getTeacherScheduleDataByIds(teacherIds, termId) {
  if (!teacherIds || teacherIds.length === 0) return [];

  const { data: teachers, error: tErr } = await supabaseAdmin
    .from('teachers')
    .select('id, first_name, middle_name, last_name, department_tags, position, designation, appointment_status')
    .in('id', teacherIds)
    .eq('is_active', true)
    .order('last_name')
    .order('first_name');
  if (tErr) throw tErr;
  if (!teachers || teachers.length === 0) return [];

  const { data: entries, error: eErr } = await supabaseAdmin
    .from('schedule_entries')
    .select(`
      id, teacher_id, day_of_week, start_time, end_time, session_type,
      subjects ( id, subject_code, title, lec_units, lab_units, credit_units, color_hex ),
      sections ( id, section_code, programs(code) ),
      venues   ( id, name, venue_type )
    `)
    .eq('term_id', termId)
    .in('teacher_id', teachers.map((t) => t.id))
    .order('day_of_week')
    .order('start_time');
  if (eErr) throw eErr;

  // "Other tasks" — non-subject weekly load (committee work, research,
  // etc.) — shown in the Teacher template's OTHER TASKS table and rolled
  // into its "Other Task(s)" hour total. Section/Venue sheets never read
  // this field, so it's harmless for them.
  const { data: otherTasks, error: otErr } = await supabaseAdmin
    .from('teacher_other_tasks')
    .select('id, teacher_id, task_name, hours_per_week')
    .eq('term_id', termId)
    .in('teacher_id', teachers.map((t) => t.id));
  if (otErr) throw otErr;

  // Break windows — shown as "Break Time" blocks on the exported grid,
  // same as the on-screen Teacher Schedule modal already shows them (see
  // getTeacherBreaksForDisplay in reports/teacher-schedules/actions/
  // reportActions.js, same query shape, batched here for every selected
  // teacher in one round trip instead of one call per teacher). Window
  // bounds aren't carried through — those only matter for the on-screen
  // "add a break" popover's own validation, not a static export. Section/
  // Venue sheets never read this field, so it's harmless for them.
  const { data: availRows, error: aErr } = await supabaseAdmin
    .from('teacher_availability')
    .select('teacher_id, day_of_week, teacher_availability_breaks(start_time, end_time)')
    .eq('term_id', termId)
    .in('teacher_id', teachers.map((t) => t.id));
  if (aErr) throw aErr;

  const byTeacher = new Map(teachers.map((t) => [t.id, { ...t, entries: [], otherTasks: [], breaks: [] }]));
  for (const e of entries ?? []) {
    byTeacher.get(e.teacher_id)?.entries.push(e);
  }
  for (const ot of otherTasks ?? []) {
    byTeacher.get(ot.teacher_id)?.otherTasks.push(ot);
  }
  for (const row of availRows ?? []) {
    const bucket = byTeacher.get(row.teacher_id)?.breaks;
    if (!bucket) continue;
    for (const b of row.teacher_availability_breaks ?? []) {
      bucket.push({ day_of_week: row.day_of_week, start_time: b.start_time, end_time: b.end_time });
    }
  }
  return [...byTeacher.values()];
}

// Lightweight list of every active venue, for the venue picker in
// print-export — not term-scoped (venues aren't a per-term entity).
export async function getVenuesForPicker() {
  const { data, error } = await supabaseAdmin
    .from('venues')
    .select('id, name, venue_type, venue_subtype')
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function getVenueScheduleDataByIds(venueIds, termId) {
  if (!venueIds || venueIds.length === 0) return [];

  const { data: venues, error: vErr } = await supabaseAdmin
    .from('venues')
    .select('id, name, venue_type, venue_subtype')
    .in('id', venueIds)
    .eq('is_active', true)
    .order('name');
  if (vErr) throw vErr;
  if (!venues || venues.length === 0) return [];

  const { data: entries, error: eErr } = await supabaseAdmin
    .from('schedule_entries')
    .select(`
      id, venue_id, day_of_week, start_time, end_time,
      subjects ( id, subject_code, title, lec_units, lab_units, credit_units, color_hex ),
      sections ( id, section_code, programs(code) ),
      teachers ( id, first_name, middle_name, last_name )
    `)
    .eq('term_id', termId)
    .in('venue_id', venues.map((v) => v.id))
    .order('day_of_week')
    .order('start_time');
  if (eErr) throw eErr;

  const byVenue = new Map(venues.map((v) => [v.id, { ...v, entries: [] }]));
  for (const e of entries ?? []) {
    byVenue.get(e.venue_id)?.entries.push(e);
  }
  return [...byVenue.values()];
}
