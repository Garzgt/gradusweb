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
  id, day_of_week, start_time, end_time, session_type,
  subjects ( id, subject_code, title, lec_units, lab_units, credit_units, color_hex, subject_type ),
  teachers ( id, first_name, middle_name, last_name ),
  venues   ( id, name, venue_type )
`;

export async function getActiveTerm() {
  const { data, error } = await supabaseAdmin
    .from('academic_terms')
    .select('id, school_year, semester')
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

export async function getSectionScheduleData(programId, termId) {
  const { data: sections, error: secErr } = await supabaseAdmin
    .from('sections')
    .select('id, section_code, year_level, semester, programs(id, code, name)')
    .eq('program_id', programId)
    .eq('term_id', termId)
    .eq('is_active', true)
    .order('year_level')
    .order('section_code');
  if (secErr) throw secErr;

  const sectionIds = (sections ?? []).map((s) => s.id);
  if (sectionIds.length === 0) return [];

  const { data: entries, error: entErr } = await supabaseAdmin
    .from('schedule_entries')
    .select(ENTRY_SELECT)
    .eq('term_id', termId)
    .in('section_id', sectionIds)
    .order('day_of_week')
    .order('start_time');
  if (entErr) throw entErr;

  const bySection = new Map();
  for (const s of sections ?? []) bySection.set(s.id, { ...s, entries: [] });
  for (const e of entries ?? []) {
    // find which section this entry belongs to
  }

  // Re-fetch per section to keep it simple and correct
  const result = [];
  for (const section of sections ?? []) {
    const { data: secEntries, error: seErr } = await supabaseAdmin
      .from('schedule_entries')
      .select(ENTRY_SELECT)
      .eq('term_id', termId)
      .eq('section_id', section.id)
      .order('day_of_week')
      .order('start_time');
    if (seErr) throw seErr;
    result.push({ ...section, entries: secEntries ?? [] });
  }
  return result;
}

export async function getTeacherScheduleData(programId, termId) {
  // Resolve program code so we can match against teachers.department_tags
  const { data: program, error: pErr } = await supabaseAdmin
    .from('programs')
    .select('code')
    .eq('id', programId)
    .single();
  if (pErr) throw pErr;

  const programCode = program?.code;
  if (!programCode) return [];

  // Fetch teachers whose department_tags contains this program's code
  const { data: teacherRows, error: tErr } = await supabaseAdmin
    .from('teachers')
    .select('id, first_name, middle_name, last_name')
    .contains('department_tags', [programCode])
    .eq('is_active', true)
    .order('last_name')
    .order('first_name');
  if (tErr) throw tErr;

  if (!teacherRows || teacherRows.length === 0) return [];

  // For each teacher load their FULL schedule for the term (all sections/programs)
  const result = [];
  for (const teacher of teacherRows) {
    const { data: entries, error: eErr } = await supabaseAdmin
      .from('schedule_entries')
      .select(`
        id, day_of_week, start_time, end_time,
        subjects ( id, subject_code, title, lec_units, lab_units, credit_units, color_hex ),
        sections ( id, section_code, programs(code) ),
        venues   ( id, name, venue_type )
      `)
      .eq('term_id', termId)
      .eq('teacher_id', teacher.id)
      .order('day_of_week')
      .order('start_time');
    if (eErr) throw eErr;
    result.push({ ...teacher, entries: entries ?? [] });
  }
  return result;
}

export async function getVenueScheduleData(venueType, termId) {
  const { data: venues, error: vErr } = await supabaseAdmin
    .from('venues')
    .select('id, name, venue_type, venue_subtype')
    .eq('venue_type', venueType)
    .eq('is_active', true)
    .order('name');
  if (vErr) throw vErr;

  const result = [];
  for (const venue of venues ?? []) {
    const { data: entries, error: eErr } = await supabaseAdmin
      .from('schedule_entries')
      .select(`
        id, day_of_week, start_time, end_time,
        subjects ( id, subject_code, title, lec_units, lab_units, credit_units, color_hex ),
        sections ( id, section_code, programs(code) ),
        teachers ( id, first_name, middle_name, last_name )
      `)
      .eq('term_id', termId)
      .eq('venue_id', venue.id)
      .order('day_of_week')
      .order('start_time');
    if (eErr) throw eErr;
    result.push({ ...venue, entries: entries ?? [] });
  }
  return result;
}
