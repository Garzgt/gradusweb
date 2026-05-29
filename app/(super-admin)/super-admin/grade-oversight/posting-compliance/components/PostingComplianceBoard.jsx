"use client"

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import styles from '../page.module.css'

const SEMESTER_LABEL = { 1: '1st Semester', 2: '2nd Semester' }
const YEAR_LABEL = { 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' }

export default function PostingComplianceBoard({ terms, programs, offerings }) {
  const router = useRouter()
  const [termFilter, setTermFilter] = useState('')
  const [programFilter, setProgramFilter] = useState('')

  const filtered = useMemo(() => {
    return offerings.filter(o => {
      if (termFilter && o.term_id !== termFilter) return false
      if (programFilter && o.program_code !== programFilter) return false
      return true
    })
  }, [offerings, termFilter, programFilter])

  return (
    <>
      {/* Page header */}
      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Grade Oversight</span>
          <h1 className={styles.pageTitle}>Posting Compliance</h1>
          <p className={styles.pageSubtitle}>
            Review grade submissions from teachers. Approve or return for revision.
          </p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{offerings.length} pending</span>
          </div>
        </div>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.filterRow}>

          <div className={`${styles.filterSelectWrap} ${styles.filterSelectWide} ${termFilter !== '' ? styles.filterSelectActive : ''}`}>
            <select
              className={styles.filterSelect}
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value)}
              aria-label="Filter by term"
            >
              <option value="">Term</option>
              {terms.map(t => (
                <option key={t.id} value={t.id}>
                  {t.school_year} — {SEMESTER_LABEL[t.semester] ?? `Sem ${t.semester}`}
                  {t.is_active ? ' (Active)' : ''}
                </option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          <div className={`${styles.filterSelectWrap} ${programFilter !== '' ? styles.filterSelectActive : ''}`}>
            <select
              className={styles.filterSelect}
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              aria-label="Filter by program"
            >
              <option value="">Program</option>
              {programs.map(p => (
                <option key={p.id} value={p.code}>{p.code}</option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

        </div>
      </div>

      {/* Table or empty state */}
      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <ChecklistIcon />
          </span>
          <h2 className={styles.emptyTitle}>
            {offerings.length === 0 ? 'No submitted grades' : 'No results match your filters'}
          </h2>
          <p className={styles.emptyBody}>
            {offerings.length === 0
              ? 'When teachers post grades, they will appear here for review and approval.'
              : 'Try adjusting your filters to see more submissions.'}
          </p>
          {(termFilter !== '' || programFilter !== '') && (
            <button className={styles.btnCancel} onClick={() => { setTermFilter(''); setProgramFilter('') }}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Section</th>
                <th>Year</th>
                <th>Teacher</th>
                <th>Term</th>
                <th>Submitted</th>
                <th>Last Posted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(o => (
                <tr key={o.class_offering_id}>
                  <td>
                    <span className={styles.teacherName}>{o.subject_code}</span>
                    <span className={styles.teacherSub}>{o.subject_title}</span>
                  </td>
                  <td>
                    <span className={styles.sectionCode}>{o.section_code ?? '—'}</span>
                  </td>
                  <td>
                    <span className={styles.dashCell}>
                      {YEAR_LABEL[o.year_level] ?? `Year ${o.year_level}`}
                    </span>
                  </td>
                  <td>
                    <span className={styles.dashCell}>{o.teacher_name || '—'}</span>
                  </td>
                  <td>
                    <span className={styles.termBadge}>
                      {o.school_year} {SEMESTER_LABEL[o.semester] ?? `Sem ${o.semester}`}
                    </span>
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles.badgePosted}`}>
                      {o.posted_count} / {o.total_count} students
                    </span>
                  </td>
                  <td>
                    <span className={styles.dashCell}>
                      {o.last_posted_at
                        ? new Date(o.last_posted_at).toLocaleDateString('en-PH', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : '—'}
                    </span>
                  </td>
                  <td>
                    <button
                      className={styles.btnReview}
                      onClick={() =>
                        router.push(
                          `/super-admin/grade-oversight/grade-status?offeringId=${o.class_offering_id}`
                        )
                      }
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/* ── Icons ── */

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function ChecklistIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  )
}
