import { fetchAllTerms, fetchAllPrograms, fetchPostedOfferings } from './services/postingComplianceService'
import PostingComplianceBoard from './components/PostingComplianceBoard'
import styles from './page.module.css'

export default async function PostingCompliancePage() {
  const [terms, programs, offerings] = await Promise.all([
    fetchAllTerms(),
    fetchAllPrograms(),
    fetchPostedOfferings(),
  ])

  return (
    <div className={styles.page}>
      <PostingComplianceBoard terms={terms} programs={programs} offerings={offerings} />
    </div>
  )
}
