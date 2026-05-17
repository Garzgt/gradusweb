import { fetchOfferingInfo, fetchOfferingGrades } from './services/gradeStatusService'
import GradeStatusMonitor from './components/GradeStatusMonitor'
import styles from './page.module.css'
import Link from 'next/link'

export default async function GradeStatusPage({ searchParams }) {
  const params = await searchParams
  const offeringId = params?.offeringId

  if (!offeringId) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <InboxIcon />
          </span>
          <h2 className={styles.emptyTitle}>No class offering selected</h2>
          <p className={styles.emptyBody}>
            Go to Posting Compliance and click Review on a submission to inspect and approve or return grades.
          </p>
          <Link href="/super-admin/grade-oversight/posting-compliance" className={styles.btnPrimary}>
            Go to Posting Compliance
          </Link>
        </div>
      </div>
    )
  }

  let info = null
  let grades = []
  let fetchError = null

  try {
    ;[info, grades] = await Promise.all([
      fetchOfferingInfo(offeringId),
      fetchOfferingGrades(offeringId),
    ])
  } catch (err) {
    fetchError = err?.message ?? 'Failed to load grades.'
  }

  if (fetchError) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>Could not load grades</h2>
          <p className={styles.emptyBody}>{fetchError}</p>
          <Link href="/super-admin/grade-oversight/posting-compliance" className={styles.btnPrimary}>
            Back to Posting Compliance
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <GradeStatusMonitor info={info} grades={grades} offeringId={offeringId} />
    </div>
  )
}

function InboxIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
      <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  )
}
