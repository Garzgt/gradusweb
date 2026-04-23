import { getAllTerms } from "./services/academicTermsService";
import TermList from "./components/TermList";
import styles from "./page.module.css";

export default async function Page() {
  const terms = await getAllTerms();
  return (
    <div className={styles.page}>
      <TermList terms={terms} />
    </div>
  );
}
