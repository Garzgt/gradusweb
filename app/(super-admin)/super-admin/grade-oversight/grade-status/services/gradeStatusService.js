import { supabaseAdmin } from '../../../../../../lib/supabaseAdmin'

export const SEMESTER_LABEL = { 1: '1st Semester', 2: '2nd Semester' }

export async function fetchOfferingInfo(offeringId) {
  const { data, error } = await supabaseAdmin
    .from('class_offerings')
    .select(`
      id, term_id,
      academic_terms(school_year, semester),
      programs(code, name),
      sections(section_code, year_level),
      subjects(subject_code, title),
      teachers(first_name, last_name)
    `)
    .eq('id', offeringId)
    .single()
  if (error) throw error
  return data
}

export async function fetchOfferingGrades(offeringId) {
  const { data, error } = await supabaseAdmin
    .from('grades')
    .select(`
      id, student_id, status,
      midterm_grade, final_term_grade,
      midterm_points, final_term_points, final_points,
      equivalent_grade, remarks, posted_at,
      students(student_number, first_name, middle_name, last_name)
    `)
    .eq('class_offering_id', offeringId)

  if (error) throw error

  return (data ?? []).sort((a, b) => {
    const la = a.students?.last_name ?? ''
    const lb = b.students?.last_name ?? ''
    return la.localeCompare(lb)
  })
}

export async function approveOfferingGrades(offeringId) {
  const { data: co } = await supabaseAdmin
    .from('class_offerings')
    .select(`
      teachers(user_id, first_name, last_name),
      subjects(subject_code, title),
      sections(section_code)
    `)
    .eq('id', offeringId)
    .single()

  const { error } = await supabaseAdmin
    .from('grades')
    .update({ status: 'approved', updated_at: new Date().toISOString() })
    .eq('class_offering_id', offeringId)
    .eq('status', 'posted')
  if (error) throw new Error(`grades update failed: ${error.message}`)

  const { error: gcErr } = await supabaseAdmin
    .from('grade_components')
    .update({ status: 'approved', updated_at: new Date().toISOString() })
    .eq('class_offering_id', offeringId)
    .eq('status', 'posted')
  if (gcErr) console.warn('[approveOfferingGrades] grade_components update failed:', gcErr.message)

  const teacherUserId = co?.teachers?.user_id
  if (teacherUserId) {
    const subjectCode = co?.subjects?.subject_code ?? ''
    const section = co?.sections?.section_code ?? ''
    const { error: notifErr } = await supabaseAdmin.from('notifications').insert({
      recipient_user_id: teacherUserId,
      notification_type: 'general',
      title: 'Grades Approved',
      message: `Your grades for ${subjectCode} (${section}) have been approved by the administrator.`,
      metadata: { class_offering_id: offeringId },
    })
    if (notifErr) console.warn('[approveOfferingGrades] notification failed:', notifErr.message)
  }
}

export async function rejectOfferingGrades(offeringId, reason) {
  const { data: co } = await supabaseAdmin
    .from('class_offerings')
    .select(`
      teachers(user_id, first_name, last_name),
      subjects(subject_code, title),
      sections(section_code)
    `)
    .eq('id', offeringId)
    .single()

  const { error } = await supabaseAdmin
    .from('grades')
    .update({ status: 'draft', updated_at: new Date().toISOString() })
    .eq('class_offering_id', offeringId)
    .eq('status', 'posted')
  if (error) throw new Error(`grades update failed: ${error.message}`)

  const { error: gcErr } = await supabaseAdmin
    .from('grade_components')
    .update({ status: 'draft', updated_at: new Date().toISOString() })
    .eq('class_offering_id', offeringId)
    .eq('status', 'posted')
  if (gcErr) console.warn('[rejectOfferingGrades] grade_components update failed:', gcErr.message)

  const teacherUserId = co?.teachers?.user_id
  if (teacherUserId) {
    const subjectCode = co?.subjects?.subject_code ?? ''
    const section = co?.sections?.section_code ?? ''
    const { error: notifErr } = await supabaseAdmin.from('notifications').insert({
      recipient_user_id: teacherUserId,
      notification_type: 'general',
      title: 'Grades Returned for Revision',
      message: `Your grades for ${subjectCode} (${section}) have been returned. Reason: ${reason}`,
      metadata: { class_offering_id: offeringId, reason },
    })
    if (notifErr) console.warn('[rejectOfferingGrades] notification failed:', notifErr.message)
  }
}
