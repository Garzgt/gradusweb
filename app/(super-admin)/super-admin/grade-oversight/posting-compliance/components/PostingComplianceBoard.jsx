"use client"

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import styles from '../page.module.css'

const SEMESTER_LABEL = { 1: '1st Semester', 2: '2nd Semester' }
const YEAR_LABEL = { 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year' }

export default function PostingComplianceBoard({ terms, offerings }) {
  const router = useRouter()
  const [termFilter, setTermFilter] = useState('')
  const [programFilter, setProgramFilter] = useState('')

  const programCodes = useMemo(
    () => [...new Set(offerings.map((o) => o.program_code).filter(Boolean))].sort(),
    [offerings]
  );

  const filtered = useMemo(() => {
    return offerings.filter(o => {
      if (termFilter && o.term_id !== termFilter) return false
      if (programFilter && o.program_code !== programFilter) return false
      return true
    })
  }, [offerings, termFilter, programFilter])

  const hasFilters = termFilter !== '' || programFilter !== ''

  function clearFilters() {
    setTermFilter('')
    setProgramFilter('')
  }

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
            <span className={styles.metaPill}>{offerings.length} pending{offerings.length !== 1 ? '' : ''}</span>
          </div>
        </div>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.filterChipRows}>
          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Term</span>
            <div className={styles.filterChips}>
              <button
                type="button"
                className={`${styles.filterChip} ${termFilter === '' ? styles.filterChipActive : ''}`}
                onClick={() => setTermFilter('')}
              >
                All
              </button>
              {terms.map(t => (
                <button
                  key={t.id}
                  type="button"
                  className={`${styles.filterChip} ${termFilter === t.id ? styles.filterChipActive : ''}`}
                  onClick={() => setTermFilter(t.id)}
                >
                  {t.school_year} — {SEMESTER_LABEL[t.semester] ?? `Sem ${t.semester}`}
                  {t.is_active && <span className={styles.activeDot} />}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.filterChipSep} aria-hidden="true" />

          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Program</span>
            <div className={styles.filterChips}>
              <button
                type="button"
                className={`${styles.filterChip} ${programFilter === '' ? styles.filterChipActive : ''}`}
                onClick={() => setProgramFilter('')}
              >
                All
              </button>
              {programCodes.map(p => (
                <button
                  key={p}
                  type="button"
                  className={`${styles.filterChip} ${programFilter === p ? styles.filterChipActive : ''}`}
                  onClick={() => setProgramFilter(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {hasFilters && (
            <button type="button" className={styles.filterClearAll} onClick={clearFilters}>
              Clear all
            </button>
          )}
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
          {hasFilters && (
            <button className={styles.btnCancel} onClick={clearFilters}>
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

function ChecklistIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  )
}
