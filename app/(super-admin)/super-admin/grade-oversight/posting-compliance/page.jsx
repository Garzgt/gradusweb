import { fetchAllTerms, fetchPostedOfferings } from './services/postingComplianceService'
import PostingComplianceBoard from './components/PostingComplianceBoard'
import styles from './page.module.css'

export default async function PostingCompliancePage() {
  const [terms, offerings] = await Promise.all([
    fetchAllTerms(),
    fetchPostedOfferings(),
  ])

  return (
    <div className={styles.page}>
      <PostingComplianceBoard terms={terms} offerings={offerings} />
    </div>
  )
}
