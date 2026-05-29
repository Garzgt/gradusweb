import { supabaseAdmin } from '../../../../../../lib/supabaseAdmin'

export const SEMESTER_LABEL = { 1: '1st Semester', 2: '2nd Semester' }

export async function fetchAllPrograms() {
  const { data, error } = await supabaseAdmin
    .from('programs')
    .select('id, code, name')
    .order('code', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function fetchAllTerms() {
  const { data, error } = await supabaseAdmin
    .from('academic_terms')
    .select('id, school_year, semester, is_active')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchPostedOfferings() {
  const { data: grades, error } = await supabaseAdmin
    .from('grades')
    .select(`
      id, class_offering_id, status, posted_at,
      class_offerings(
        id, term_id,
        academic_terms(id, school_year, semester),
        programs(id, code, name),
        sections(id, section_code, year_level),
        subjects(id, subject_code, title),
        teachers(id, first_name, last_name)
      )
    `)
    .eq('status', 'posted')

  if (error) throw error
  if (!grades?.length) return []

  const offeringMap = new Map()
  for (const grade of grades) {
    const co = grade.class_offerings
    if (!co) continue

    if (!offeringMap.has(grade.class_offering_id)) {
      offeringMap.set(grade.class_offering_id, {
        class_offering_id: grade.class_offering_id,
        term_id: co.term_id,
        school_year: co.academic_terms?.school_year,
        semester: co.academic_terms?.semester,
        program_code: co.programs?.code,
        program_name: co.programs?.name,
        section_code: co.sections?.section_code,
        year_level: co.sections?.year_level,
        subject_code: co.subjects?.subject_code,
        subject_title: co.subjects?.title,
        teacher_name: [co.teachers?.last_name, co.teachers?.first_name]
          .filter(Boolean)
          .join(', '),
        posted_count: 0,
        total_count: 0,
        last_posted_at: null,
      })
    }

    const entry = offeringMap.get(grade.class_offering_id)
    entry.posted_count++
    if (!entry.last_posted_at || grade.posted_at > entry.last_posted_at) {
      entry.last_posted_at = grade.posted_at
    }
  }

  const offerings = Array.from(offeringMap.values())

  if (offerings.length > 0) {
    const offeringIds = offerings.map(o => o.class_offering_id)
    const { data: cs } = await supabaseAdmin
      .from('class_students')
      .select('class_offering_id')
      .in('class_offering_id', offeringIds)
      .eq('is_active', true)

    const countMap = new Map()
    for (const row of (cs ?? [])) {
      countMap.set(row.class_offering_id, (countMap.get(row.class_offering_id) ?? 0) + 1)
    }
    for (const o of offerings) {
      o.total_count = countMap.get(o.class_offering_id) ?? o.posted_count
    }
  }

  return offerings.sort((a, b) => new Date(b.last_posted_at) - new Date(a.last_posted_at))
}
