"use client"

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import styles from '../page.module.css'

const SEMESTER_LABEL = { 1: '1st Semester', 2: '2nd Semester' }
const YEAR_LABEL = { 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' }

export default function GradeStatusMonitor({ info, grades, offeringId }) {
  const router = useRouter()
  const [toast, setToast] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const postedGrades   = grades.filter(g => g.status === 'posted')
  const approvedGrades = grades.filter(g => g.status === 'approved')
  const passedCount    = grades.filter(g => g.remarks === 'PASSED').length
  const failedCount    = grades.filter(g => g.remarks === 'FAILED').length
  const droppedCount   = grades.filter(g => g.remarks === 'DROPPED').length

  const canAct = postedGrades.length > 0 && !submitting

  function showToast(message, type) {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  async function handleApprove() {
    if (!canAct) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/super-admin/grade-oversight/grade-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', offeringId }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.message || 'Approval failed.')
      }
      showToast('Grades approved. Teacher has been notified.', 'success')
      setTimeout(() => router.push('/super-admin/grade-oversight/posting-compliance'), 1600)
    } catch (err) {
      showToast(err.message || 'Approval failed.', 'error')
      setSubmitting(false)
    }
  }

  async function handleReject() {
    if (!rejectReason.trim()) {
      showToast('Please enter a reason for returning the grades.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/super-admin/grade-oversight/grade-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', offeringId, reason: rejectReason.trim() }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.message || 'Return action failed.')
      }
      setShowRejectModal(false)
      showToast('Grades returned. Teacher has been notified.', 'success')
      setTimeout(() => router.push('/super-admin/grade-oversight/posting-compliance'), 1600)
    } catch (err) {
      showToast(err.message || 'Return action failed.', 'error')
      setSubmitting(false)
    }
  }

  const subjectLabel  = info ? `${info.subjects?.subject_code} — ${info.subjects?.title}` : '—'
  const sectionLabel  = info?.sections?.section_code ?? '—'
  const termLabel     = info
    ? `${info.academic_terms?.school_year} ${SEMESTER_LABEL[info.academic_terms?.semester] ?? ''}`
    : '—'
  const teacherLabel  = info?.teachers
    ? `${info.teachers.last_name}, ${info.teachers.first_name}`
    : '—'
  const programLabel  = info?.programs?.code ?? '—'
  const yearLabel     = YEAR_LABEL[info?.sections?.year_level] ?? '—'

  return (
    <>
      {/* Toast */}
      {toast && (
        <div
          className={`${styles.toast} ${toast.type === 'success' ? styles.toastSuccess : styles.toastError}`}
          role="status"
          aria-live="polite"
        >
          <span className={`${styles.toastIconWrap} ${toast.type === 'success' ? styles.toastIconWrapSuccess : styles.toastIconWrapError}`}>
            {toast.type === 'success' ? <ToastCheckIcon /> : <ToastAlertIcon />}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => setToast(null)} aria-label="Dismiss">
            <ToastCloseIcon />
          </button>
        </div>
      )}

      {/* Page header */}
      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <button
            className={styles.backBtn}
            onClick={() => router.push('/super-admin/grade-oversight/posting-compliance')}
          >
            <ChevronLeftIcon />
            Posting Compliance
          </button>
          <span className={styles.pageEyebrow}>Grade Oversight</span>
          <h1 className={styles.pageTitle}>Grade Review</h1>
          <p className={styles.pageSubtitle}>{subjectLabel} · {sectionLabel} · {termLabel}</p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{programLabel}</span>
            <span className={styles.metaPill}>{yearLabel}</span>
            <span className={styles.metaPill}>{teacherLabel}</span>
          </div>
        </div>
        <div className={styles.pageHeaderActions}>
          <button
            className={styles.btnDanger}
            onClick={() => setShowRejectModal(true)}
            disabled={!canAct}
            title={!canAct ? 'No posted grades to return' : undefined}
          >
            Return for Revision
          </button>
          <button
            className={styles.btnApprove}
            onClick={handleApprove}
            disabled={!canAct}
            title={!canAct ? 'No posted grades to approve' : undefined}
          >
            {submitting ? 'Processing…' : 'Approve All'}
          </button>
        </div>
      </section>

      {/* Stats strip */}
      <div className={styles.statsStrip}>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{grades.length}</span>
          <span className={styles.statLabel}>Total Students</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${styles.statValuePosted}`}>{postedGrades.length}</span>
          <span className={styles.statLabel}>Awaiting Review</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${styles.statValueApproved}`}>{approvedGrades.length}</span>
          <span className={styles.statLabel}>Approved</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${styles.statValuePassed}`}>{passedCount}</span>
          <span className={styles.statLabel}>Passed</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${styles.statValueFailed}`}>{failedCount}</span>
          <span className={styles.statLabel}>Failed</span>
        </div>
        {droppedCount > 0 && (
          <div className={styles.statCard}>
            <span className={`${styles.statValue} ${styles.statValueDropped}`}>{droppedCount}</span>
            <span className={styles.statLabel}>Dropped</span>
          </div>
        )}
      </div>

      {/* Already-actioned banner */}
      {postedGrades.length === 0 && grades.length > 0 && (
        <div className={styles.noActionBanner}>
          <InfoIcon />
          <span>
            All grades for this class are already{' '}
            <strong>{approvedGrades.length > 0 ? 'approved' : 'in draft'}</strong>. No further action needed.
          </span>
        </div>
      )}

      {/* Grades table */}
      {grades.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}><UserIcon /></span>
          <h2 className={styles.emptyTitle}>No grade records found</h2>
          <p className={styles.emptyBody}>This class offering has no grade records yet.</p>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Student</th>
                <th>Student No.</th>
                <th>Midterm</th>
                <th>Final Term</th>
                <th>Final Pts</th>
                <th>Equivalent</th>
                <th>Remarks</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g, idx) => {
                const s = g.students
                const studentName = s
                  ? `${s.last_name}, ${s.first_name}${s.middle_name ? ' ' + s.middle_name.charAt(0) + '.' : ''}`
                  : '—'
                return (
                  <tr key={g.id}>
                    <td><span className={styles.dashCell}>{idx + 1}</span></td>
                    <td><span className={styles.teacherName}>{studentName}</span></td>
                    <td><span className={styles.employeeNo}>{s?.student_number ?? '—'}</span></td>
                    <td><span className={styles.gradeCell}>{g.midterm_grade ?? '—'}</span></td>
                    <td><span className={styles.gradeCell}>{g.final_term_grade ?? '—'}</span></td>
                    <td><span className={styles.gradeCell}>{g.final_points ?? '—'}</span></td>
                    <td><span className={styles.gradeCell}>{g.equivalent_grade ?? '—'}</span></td>
                    <td>
                      {g.remarks ? (
                        <span className={`${styles.badge} ${
                          g.remarks === 'PASSED'  ? styles.badgePassed  :
                          g.remarks === 'FAILED'  ? styles.badgeFailed  :
                          g.remarks === 'DROPPED' ? styles.badgeDropped :
                          styles.badgeInc
                        }`}>
                          {g.remarks}
                        </span>
                      ) : (
                        <span className={styles.dashCell}>—</span>
                      )}
                    </td>
                    <td>
                      <span className={`${styles.badge} ${
                        g.status === 'approved' ? styles.badgeActive  :
                        g.status === 'posted'   ? styles.badgePosted  :
                        g.status === 'rejected' ? styles.badgeFailed  :
                        styles.badgeDraft
                      }`}>
                        {g.status}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject / Return modal */}
      {showRejectModal && (
        <div className={styles.dialogOverlay}>
          <div className={styles.dialog}>
            <div className={styles.dialogDangerHeader}>
              <span className={styles.dialogDangerIcon}><ReturnIcon /></span>
              <div>
                <p className={styles.dialogTitle}>Return Grades for Revision</p>
                <p className={styles.dialogTeacherName}>{subjectLabel} · {sectionLabel}</p>
              </div>
            </div>
            <p style={{ fontSize: '0.875rem', color: '#6b7d94', margin: '0 0 14px', lineHeight: 1.55 }}>
              Provide a reason so the teacher knows exactly what to correct before re-submitting.
            </p>
            <textarea
              className={styles.rejectTextarea}
              rows={4}
              placeholder="e.g. Some students are missing final term grades. Please review and repost."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              disabled={submitting}
            />
            <div className={styles.dialogActions}>
              <button
                className={styles.btnCancel}
                onClick={() => { setShowRejectModal(false); setRejectReason('') }}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className={styles.btnDanger}
                onClick={handleReject}
                disabled={submitting || !rejectReason.trim()}
              >
                {submitting ? 'Sending…' : 'Return to Teacher'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/* ── Icons ── */

function ChevronLeftIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}

function ToastCheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function ToastAlertIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  )
}

function ToastCloseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

function UserIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

function ReturnIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 .49-4.5" />
    </svg>
  )
}
